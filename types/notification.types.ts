/**
 * Notification and communication types
 * Requirements: 32.9
 */

import type { Booking, Profile } from "./database.types";

// Email template data
export interface EmailTemplateData {
  to: string;
  subject: string;
  booking?: Booking;
  customer?: Profile;
  customData?: Record<string, unknown>;
}

// SMS message data
export interface SMSMessageData {
  to: string;
  message: string;
  bookingReference?: string;
}

// Email sending result
export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

// SMS sending result
export interface SMSResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

// Notification preferences
export interface NotificationPreferences {
  emailEnabled: boolean;
  smsEnabled: boolean;
  bookingConfirmation: boolean;
  bookingReminder: boolean;
  bookingCancellation: boolean;
  reviewRequest: boolean;
  promotionalEmails: boolean;
}

// WhatsApp message data
export interface WhatsAppMessageData {
  to: string;
  message: string;
  bookingReference?: string;
}

// Notification queue item
export interface NotificationQueueItem {
  type: "email" | "sms" | "whatsapp";
  recipient: string;
  data: EmailTemplateData | SMSMessageData | WhatsAppMessageData;
  priority: "high" | "normal" | "low";
  scheduledAt?: Date;
  retryCount: number;
}
