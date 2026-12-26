/**
 * Payment-related custom types
 * Requirements: 32.9
 */

import type { PaymentProvider } from "./database.types";

// Payment initialization response
export interface PaymentInitResponse {
  success: boolean;
  authorizationUrl?: string;
  reference: string;
  provider: PaymentProvider;
  error?: string;
}

// Payment verification response
export interface PaymentVerificationResponse {
  success: boolean;
  transactionId?: string;
  amount?: number;
  /** ISO 4217 code reported by the provider (uppercase). */
  currency?: string;
  status: "success" | "failed" | "pending";
  message?: string;
}

// Webhook payload structure
export interface WebhookPayload {
  event: string;
  data: {
    reference: string;
    amount: number;
    status: string;
    customer: {
      email: string;
      phone?: string;
    };
    metadata?: Record<string, unknown>;
  };
}

// Payment method option
export interface PaymentMethod {
  provider: PaymentProvider;
  name: string;
  logo: string;
  enabled: boolean;
}

// Refund request
export interface RefundRequest {
  bookingId: string;
  amount: number;
  reason: string;
}

// Refund response
export interface RefundResponse {
  success: boolean;
  refundId?: string;
  amount?: number;
  error?: string;
}
