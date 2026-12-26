/**
 * Error Logging Service
 *
 * Centralized error logging with sensitive data redaction.
 * Requirements: 56.1, 56.2, 56.3, 56.8
 */

import { createClient } from "@/lib/supabase/server";

export type LogLevel = "info" | "warn" | "error" | "critical";

export interface ErrorLogEntry {
  level: LogLevel;
  message: string;
  error?: Error;
  context?: Record<string, unknown>;
  userId?: string;
  timestamp: Date;
}

/**
 * Sensitive fields that should be redacted from logs
 */
const SENSITIVE_FIELDS = [
  "password",
  "token",
  "secret",
  "apiKey",
  "api_key",
  "authorization",
  "credit_card",
  "creditCard",
  "cvv",
  "ssn",
  "payment_method",
  "paymentMethod",
  "card_number",
  "cardNumber",
];

/**
 * Redact sensitive information from objects
 */
function redactSensitiveData(data: unknown): unknown {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data === "string") {
    // Redact potential credit card numbers (simple pattern)
    return data.replace(
      /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
      "****-****-****-****",
    );
  }

  if (Array.isArray(data)) {
    return data.map(redactSensitiveData);
  }

  if (typeof data === "object") {
    const redacted: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();
      const isSensitive = SENSITIVE_FIELDS.some((field) =>
        lowerKey.includes(field.toLowerCase()),
      );

      if (isSensitive) {
        redacted[key] = "[REDACTED]";
      } else {
        redacted[key] = redactSensitiveData(value);
      }
    }
    return redacted;
  }

  return data;
}

/**
 * Format error for logging
 */
function formatError(error: Error): Record<string, unknown> {
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
    cause: error.cause,
  };
}

/**
 * Error Logging Service
 */
export class ErrorLoggingService {
  /**
   * Log an error with context
   */
  static async logError(entry: ErrorLogEntry): Promise<void> {
    try {
      // Redact sensitive data from context
      const redactedContext = entry.context
        ? (redactSensitiveData(entry.context) as Record<string, unknown>)
        : undefined;

      // Format error if present
      const errorDetails = entry.error ? formatError(entry.error) : undefined;

      // Log to console with appropriate level
      const consoleMethod =
        entry.level === "critical" || entry.level === "error"
          ? console.error
          : entry.level === "warn"
            ? console.warn
            : console.log;

      consoleMethod(`[${entry.level.toUpperCase()}]`, entry.message, {
        error: errorDetails,
        context: redactedContext,
      });

      // Store in database for admin review
      const supabase = await createClient();
      await (supabase as any).from("error_logs").insert({
        level: entry.level,
        message: entry.message,
        error_details: errorDetails,
        context: redactedContext,
        user_id: entry.userId,
        created_at: entry.timestamp.toISOString(),
      });

      // In production, you would also send to external monitoring service
      // Example: Sentry, LogRocket, DataDog, etc.
      if (process.env.NODE_ENV === "production") {
        // await sendToMonitoringService({
        //   level: entry.level,
        //   message: entry.message,
        //   error: errorDetails,
        //   context: redactedContext,
        //   user_id: entry.userId,
        //   timestamp: entry.timestamp.toISOString(),
        // });
      }
    } catch (loggingError) {
      // Fallback to console if logging fails
      console.error("Failed to log error:", loggingError);
      console.error("Original error:", entry.error);
    }
  }

  /**
   * Log Server Action errors
   */
  static async logServerActionError(
    actionName: string,
    error: Error,
    userId?: string,
    context?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      level: "error",
      message: `Server Action failed: ${actionName}`,
      error,
      context: {
        actionName,
        ...context,
      },
      userId,
      timestamp: new Date(),
    });
  }

  /**
   * Log payment webhook events
   */
  static async logWebhookEvent(
    provider: string,
    event: string,
    success: boolean,
    payload?: Record<string, unknown>,
    error?: Error,
  ): Promise<void> {
    await this.logError({
      level: success ? "info" : "error",
      message: `Webhook ${event} from ${provider}: ${success ? "success" : "failed"}`,
      error,
      context: {
        provider,
        event,
        success,
        payload: payload ? redactSensitiveData(payload) : undefined,
      },
      timestamp: new Date(),
    });
  }

  /**
   * Log authentication failures
   */
  static async logAuthFailure(
    reason: string,
    email?: string,
    context?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      level: "warn",
      message: `Authentication failed: ${reason}`,
      context: {
        reason,
        email: email ? email.replace(/(.{2}).*(@.*)/, "$1***$2") : undefined, // Partially redact email
        ...context,
      },
      timestamp: new Date(),
    });
  }

  /**
   * Log critical errors that require immediate attention
   */
  static async logCritical(
    message: string,
    error: Error,
    context?: Record<string, unknown>,
  ): Promise<void> {
    await this.logError({
      level: "critical",
      message,
      error,
      context,
      timestamp: new Date(),
    });

    // In production, trigger alerts (email, SMS, Slack, etc.)
    if (process.env.NODE_ENV === "production") {
      // await sendCriticalAlert(message, error);
    }
  }

  /**
   * Log API response times for monitoring
   */
  static async logApiPerformance(
    endpoint: string,
    method: string,
    duration: number,
    statusCode: number,
  ): Promise<void> {
    // Only log slow requests or errors
    if (duration > 3000 || statusCode >= 400) {
      await this.logError({
        level: statusCode >= 500 ? "error" : "warn",
        message: `API performance issue: ${method} ${endpoint}`,
        context: {
          endpoint,
          method,
          duration,
          statusCode,
        },
        timestamp: new Date(),
      });
    }
  }
}
