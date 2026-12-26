/**
 * Error Handling Utilities
 *
 * Provides utilities for handling different types of errors with retry logic.
 * Requirements: 27.1, 27.2, 27.3, 27.6, 27.7, 27.8, 27.9
 */

import { toast } from "./toast";

/**
 * Error types for categorization
 */
export enum ErrorType {
  VALIDATION = "validation",
  NETWORK = "network",
  PAYMENT = "payment",
  DATABASE = "database",
  AUTHENTICATION = "authentication",
  AUTHORIZATION = "authorization",
  NOT_FOUND = "not_found",
  SERVER = "server",
  UNKNOWN = "unknown",
}

/**
 * Custom error class with type information
 */
export class AppError extends Error {
  constructor(
    message: string,
    public type: ErrorType,
    public statusCode?: number,
    public retryable: boolean = false,
    public context?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * Detect error type from error object
 */
export function detectErrorType(error: unknown): ErrorType {
  if (error instanceof AppError) {
    return error.type;
  }

  const errorMessage =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error).toLowerCase();

  if (errorMessage.includes("network") || errorMessage.includes("fetch")) {
    return ErrorType.NETWORK;
  }

  if (
    errorMessage.includes("payment") ||
    errorMessage.includes("transaction")
  ) {
    return ErrorType.PAYMENT;
  }

  if (errorMessage.includes("validation") || errorMessage.includes("invalid")) {
    return ErrorType.VALIDATION;
  }

  if (
    errorMessage.includes("unauthorized") ||
    errorMessage.includes("not authenticated")
  ) {
    return ErrorType.AUTHENTICATION;
  }

  if (
    errorMessage.includes("forbidden") ||
    errorMessage.includes("not authorized")
  ) {
    return ErrorType.AUTHORIZATION;
  }

  if (errorMessage.includes("not found")) {
    return ErrorType.NOT_FOUND;
  }

  if (errorMessage.includes("database") || errorMessage.includes("query")) {
    return ErrorType.DATABASE;
  }

  return ErrorType.UNKNOWN;
}

/**
 * Get user-friendly error message
 */
export function getUserFriendlyMessage(error: unknown): string {
  const errorType = detectErrorType(error);
  const originalMessage =
    error instanceof Error ? error.message : String(error);

  switch (errorType) {
    case ErrorType.VALIDATION:
      return "Please check your input and try again.";
    case ErrorType.NETWORK:
      return "Network error. Please check your connection and try again.";
    case ErrorType.PAYMENT:
      return (
        originalMessage ||
        "Payment processing failed. Please try again or use a different payment method."
      );
    case ErrorType.DATABASE:
      return "We're experiencing technical difficulties. Please try again later.";
    case ErrorType.AUTHENTICATION:
      return "Please sign in to continue.";
    case ErrorType.AUTHORIZATION:
      return "You don't have permission to perform this action.";
    case ErrorType.NOT_FOUND:
      return "The requested resource was not found.";
    case ErrorType.SERVER:
      return "Server error. Please try again later.";
    default:
      return "An unexpected error occurred. Please try again.";
  }
}

/**
 * Display error toast based on error type
 */
export function displayErrorToast(error: unknown, customMessage?: string) {
  const errorType = detectErrorType(error);
  const message = customMessage || getUserFriendlyMessage(error);
  const originalMessage = error instanceof Error ? error.message : undefined;

  // For network errors, show retry option
  if (errorType === ErrorType.NETWORK) {
    toast.error("Network Error", message);
  } else if (errorType === ErrorType.PAYMENT) {
    toast.error("Payment Failed", message);
  } else if (errorType === ErrorType.VALIDATION) {
    toast.error("Validation Error", message);
  } else {
    toast.error("Error", message);
  }

  // Log original error to console in development
  if (process.env.NODE_ENV === "development" && originalMessage) {
    console.error("Original error:", originalMessage);
  }
}

/**
 * Retry configuration
 */
export interface RetryConfig {
  maxAttempts: number;
  delayMs: number;
  backoff?: boolean;
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Execute function with retry logic
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  config: RetryConfig = { maxAttempts: 3, delayMs: 1000 },
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if error is retryable
      const errorType = detectErrorType(error);
      const isRetryable =
        errorType === ErrorType.NETWORK ||
        errorType === ErrorType.DATABASE ||
        (error instanceof AppError && error.retryable);

      if (!isRetryable || attempt === config.maxAttempts) {
        throw lastError;
      }

      // Call retry callback
      if (config.onRetry) {
        config.onRetry(attempt, lastError);
      }

      // Calculate delay with optional exponential backoff
      const delay = config.backoff
        ? config.delayMs * Math.pow(2, attempt - 1)
        : config.delayMs;

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

/**
 * Handle form validation errors
 */
export function handleValidationError(
  error: unknown,
  setError?: (field: string, error: { message: string }) => void,
) {
  if (error instanceof Error) {
    try {
      // Try to parse as validation error with field information
      const parsed = JSON.parse(error.message);
      if (parsed.fields && setError) {
        Object.entries(parsed.fields).forEach(([field, message]) => {
          setError(field, { message: message as string });
        });
        return;
      }
    } catch {
      // Not a JSON validation error, continue
    }
  }

  // Display generic validation error
  displayErrorToast(error);
}

/**
 * Handle network errors with retry option
 */
export function handleNetworkError(error: unknown, onRetry?: () => void): void {
  const message = getUserFriendlyMessage(error);

  if (onRetry) {
    toast.error("Network Error", `${message} Click to retry.`);
    // In a real implementation, you'd add a retry button to the toast
  } else {
    toast.networkError();
  }
}

/**
 * Handle payment errors with specific failure reasons
 */
export function handlePaymentError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);

  // Extract specific payment failure reasons
  let failureReason = "Payment processing failed.";

  if (message.includes("insufficient")) {
    failureReason =
      "Insufficient funds. Please use a different payment method.";
  } else if (message.includes("declined")) {
    failureReason =
      "Payment declined by your bank. Please contact your bank or try another card.";
  } else if (message.includes("expired")) {
    failureReason = "Card expired. Please use a different payment method.";
  } else if (message.includes("invalid")) {
    failureReason = "Invalid payment details. Please check and try again.";
  }

  toast.error("Payment Failed", failureReason);
}

/**
 * Handle database errors
 */
export function handleDatabaseError(error: unknown): void {
  console.error("Database error:", error);
  toast.error(
    "Technical Error",
    "We're experiencing technical difficulties. Please try again later.",
  );
}

/**
 * Preserve form data in session storage for retry
 */
export function preserveFormData(
  formId: string,
  data: Record<string, unknown>,
): void {
  try {
    sessionStorage.setItem(`form_${formId}`, JSON.stringify(data));
  } catch (error) {
    console.error("Failed to preserve form data:", error);
  }
}

/**
 * Restore preserved form data
 */
export function restoreFormData(
  formId: string,
): Record<string, unknown> | null {
  try {
    const data = sessionStorage.getItem(`form_${formId}`);
    if (data) {
      sessionStorage.removeItem(`form_${formId}`);
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Failed to restore form data:", error);
  }
  return null;
}

/**
 * Clear preserved form data
 */
export function clearFormData(formId: string): void {
  try {
    sessionStorage.removeItem(`form_${formId}`);
  } catch (error) {
    console.error("Failed to clear form data:", error);
  }
}
