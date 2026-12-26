/**
 * Payment Service - Multi-Provider Payment Integration
 *
 * Provides abstraction layer for Paystack (primary) and Flutterwave payment providers.
 * Requirements: 6.1, 6.2, 6.3, 15.8, 15.9
 *
 * Server-only: provider secret keys are read from the server environment here;
 * importing this module from client code fails the build. No card data is
 * received or stored (the provider hosts the card form).
 */
import "server-only";

import type {
  PaymentInitResponse,
  PaymentVerificationResponse,
} from "@/types/payment.types";
import type { PaymentProvider } from "@/types/database.types";

/**
 * Payment Provider Interface
 * All payment providers must implement this interface
 */
export interface IPaymentProvider {
  initialize(
    amount: number,
    email: string,
    reference: string,
    metadata?: Record<string, unknown>,
  ): Promise<PaymentInitResponse>;

  verify(reference: string): Promise<PaymentVerificationResponse>;

  verifyWebhookSignature(payload: string, signature: string): boolean;
}

/**
 * Paystack Payment Provider
 * Primary payment provider for Nigerian market
 */
export class PaystackProvider implements IPaymentProvider {
  private secretKey: string;
  private baseUrl = "https://api.paystack.co";

  constructor() {
    this.secretKey = process.env.PAYSTACK_SECRET_KEY || "";
    if (!this.secretKey) {
      throw new Error("PAYSTACK_SECRET_KEY environment variable is not set");
    }
  }

  async initialize(
    amount: number,
    email: string,
    reference: string,
    metadata?: Record<string, unknown>,
  ): Promise<PaymentInitResponse> {
    try {
      // Paystack expects amount in kobo (smallest currency unit)
      const amountInKobo = Math.round(amount * 100);

      const response = await fetch(`${this.baseUrl}/transaction/initialize`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountInKobo,
          email,
          reference,
          metadata,
          callback_url: `${process.env.NEXT_PUBLIC_SITE_URL}/api/payments/callback`,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.status) {
        return {
          success: false,
          reference,
          provider: "paystack",
          error: data.message || "Failed to initialize Paystack payment",
        };
      }

      return {
        success: true,
        authorizationUrl: data.data.authorization_url,
        reference: data.data.reference,
        provider: "paystack",
      };
    } catch (error) {
      console.error("Paystack initialization error:", error);
      return {
        success: false,
        reference,
        provider: "paystack",
        error:
          error instanceof Error
            ? error.message
            : "Unknown error during Paystack initialization",
      };
    }
  }

  async verify(reference: string): Promise<PaymentVerificationResponse> {
    try {
      const response = await fetch(
        `${this.baseUrl}/transaction/verify/${reference}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${this.secretKey}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok || !data.status) {
        return {
          success: false,
          status: "failed",
          message: data.message || "Failed to verify Paystack payment",
        };
      }

      const transactionData = data.data;
      const isSuccessful = transactionData.status === "success";

      return {
        success: isSuccessful,
        transactionId: transactionData.id?.toString(),
        amount: transactionData.amount / 100, // Convert from kobo to naira
        currency: String(transactionData.currency ?? '').toUpperCase() || undefined,
        status: isSuccessful ? "success" : "failed",
        message: transactionData.gateway_response,
      };
    } catch (error) {
      console.error("Paystack verification error:", error);
      return {
        success: false,
        status: "failed",
        message:
          error instanceof Error
            ? error.message
            : "Unknown error during Paystack verification",
      };
    }
  }

  verifyWebhookSignature(payload: string, signature: string): boolean {
    try {
      const crypto = require("crypto");
      const hash = crypto
        .createHmac("sha512", this.secretKey)
        .update(payload)
        .digest("hex");
      return hash === signature;
    } catch (error) {
      console.error("Paystack webhook signature verification error:", error);
      return false;
    }
  }
}

/**
 * Flutterwave Payment Provider
 * Secondary payment provider
 */
export class FlutterwaveProvider implements IPaymentProvider {
  private secretKey: string;
  private baseUrl = "https://api.flutterwave.com/v3";

  constructor() {
    this.secretKey = process.env.FLUTTERWAVE_SECRET_KEY || "";
    if (!this.secretKey) {
      throw new Error("FLUTTERWAVE_SECRET_KEY environment variable is not set");
    }
  }

  async initialize(
    amount: number,
    email: string,
    reference: string,
    metadata?: Record<string, unknown>,
  ): Promise<PaymentInitResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/payments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tx_ref: reference,
          amount,
          currency: "NGN",
          redirect_url: `${process.env.NEXT_PUBLIC_SITE_URL}/api/payments/callback`,
          customer: {
            email,
          },
          customizations: {
            title: "Hilton-Rides Booking",
            description: "Luxury car rental payment",
            logo: `${process.env.NEXT_PUBLIC_SITE_URL}/logo.png`,
          },
          meta: metadata,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.status !== "success") {
        return {
          success: false,
          reference,
          provider: "flutterwave",
          error: data.message || "Failed to initialize Flutterwave payment",
        };
      }

      return {
        success: true,
        authorizationUrl: data.data.link,
        reference,
        provider: "flutterwave",
      };
    } catch (error) {
      console.error("Flutterwave initialization error:", error);
      return {
        success: false,
        reference,
        provider: "flutterwave",
        error:
          error instanceof Error
            ? error.message
            : "Unknown error during Flutterwave initialization",
      };
    }
  }

  async verify(reference: string): Promise<PaymentVerificationResponse> {
    try {
      const response = await fetch(
        `${this.baseUrl}/transactions/verify_by_reference?tx_ref=${reference}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${this.secretKey}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok || data.status !== "success") {
        return {
          success: false,
          status: "failed",
          message: data.message || "Failed to verify Flutterwave payment",
        };
      }

      const transactionData = data.data;
      const isSuccessful =
        transactionData.status === "successful" && transactionData.amount >= 0;

      return {
        success: isSuccessful,
        transactionId: transactionData.id?.toString(),
        amount: transactionData.amount,
        currency:
          String(transactionData.currency ?? "").toUpperCase() || undefined,
        status: isSuccessful ? "success" : "failed",
        message: transactionData.processor_response,
      };
    } catch (error) {
      console.error("Flutterwave verification error:", error);
      return {
        success: false,
        status: "failed",
        message:
          error instanceof Error
            ? error.message
            : "Unknown error during Flutterwave verification",
      };
    }
  }

  verifyWebhookSignature(_payload: string, signature: string): boolean {
    try {
      const secretHash = process.env.FLUTTERWAVE_WEBHOOK_SECRET_HASH || "";
      if (!secretHash) {
        console.error("FLUTTERWAVE_WEBHOOK_SECRET_HASH is not set");
        return false;
      }
      return signature === secretHash;
    } catch (error) {
      console.error("Flutterwave webhook signature verification error:", error);
      return false;
    }
  }
}

/**
 * Payment Service Factory
 * Returns the appropriate payment provider instance
 */
export class PaymentService {
  /** Primary (default) payment provider. */
  static readonly DEFAULT_PROVIDER: PaymentProvider = "paystack";

  static getProvider(provider: PaymentProvider): IPaymentProvider {
    switch (provider) {
      case "paystack":
        return new PaystackProvider();
      case "flutterwave":
        return new FlutterwaveProvider();
      default:
        throw new Error(`Unsupported payment provider: ${provider}`);
    }
  }

  /**
   * Initialize payment with the specified provider
   */
  static async initializePayment(
    provider: PaymentProvider,
    amount: number,
    email: string,
    reference: string,
    metadata?: Record<string, unknown>,
  ): Promise<PaymentInitResponse> {
    const providerInstance = this.getProvider(provider);
    return providerInstance.initialize(amount, email, reference, metadata);
  }

  /**
   * Verify payment with the specified provider
   */
  static async verifyPayment(
    provider: PaymentProvider,
    reference: string,
  ): Promise<PaymentVerificationResponse> {
    const providerInstance = this.getProvider(provider);
    return providerInstance.verify(reference);
  }

  /**
   * Verify webhook signature
   */
  static verifyWebhookSignature(
    provider: PaymentProvider,
    payload: string,
    signature: string,
  ): boolean {
    const providerInstance = this.getProvider(provider);
    return providerInstance.verifyWebhookSignature(payload, signature);
  }

  /**
   * Generate unique payment reference
   */
  static generatePaymentReference(bookingId: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `HR-PAY-${timestamp}-${random}-${bookingId.substring(0, 8)}`;
  }
}
