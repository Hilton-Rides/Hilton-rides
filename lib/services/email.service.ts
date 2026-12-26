import nodemailer from "nodemailer";
import { render } from "@react-email/render";
import { emailRateLimit } from "@/lib/utils/rate-limit";

// Email configuration from environment variables
const SMTP_CONFIG = {
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
};

// Create reusable transporter
const createTransporter = () => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    console.warn(
      "SMTP credentials not configured. Email sending will be disabled.",
    );
    return null;
  }

  return nodemailer.createTransport(SMTP_CONFIG);
};

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Send an email using Nodemailer
 * Includes retry logic for failed deliveries
 * Requirements: 53.3
 */
export async function sendEmail(
  options: EmailOptions,
  userId?: string,
): Promise<boolean> {
  // Rate limiting: 10 emails per hour
  const identifier = userId || options.to;
  const { success: rateLimitSuccess } = await emailRateLimit.limit(identifier);

  if (!rateLimitSuccess) {
    console.warn(`Email rate limit exceeded for ${identifier}`);
    return false;
  }

  const transporter = createTransporter();

  if (!transporter) {
    console.error("Email transporter not configured");
    return false;
  }

  const mailOptions = {
    from: `Hilton Rides <${process.env.SMTP_USER}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully to ${options.to}`);
    return true;
  } catch (error) {
    console.error("Failed to send email:", error);

    // Retry once on failure
    try {
      console.log("Retrying email send...");
      await transporter.sendMail(mailOptions);
      console.log(`Email sent successfully on retry to ${options.to}`);
      return true;
    } catch (retryError) {
      console.error("Failed to send email on retry:", retryError);
      return false;
    }
  }
}

/**
 * Render a React Email component to HTML
 */
export async function renderEmail(
  component: React.ReactElement,
): Promise<string> {
  return render(component);
}

/**
 * Send booking confirmation email
 */
export async function sendBookingConfirmation(
  email: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    vehicleName: string;
    startDate: string;
    endDate: string;
    totalAmount: number;
    dashboardUrl: string;
  },
): Promise<boolean> {
  // Import dynamically to avoid circular dependencies
  const { BookingConfirmationEmail } =
    await import("@/emails/booking-confirmation");

  const html = await renderEmail(BookingConfirmationEmail(bookingData));

  return sendEmail({
    to: email,
    subject: `Booking Confirmed - ${bookingData.referenceNumber}`,
    html,
  });
}

/**
 * Send booking reminder email (24 hours before)
 */
export async function sendBookingReminder(
  email: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    vehicleName: string;
    startDate: string;
    pickupLocation: string;
    dashboardUrl: string;
  },
): Promise<boolean> {
  const { BookingReminderEmail } = await import("@/emails/booking-reminder");

  const html = await renderEmail(BookingReminderEmail(bookingData));

  return sendEmail({
    to: email,
    subject: `Reminder: Your booking starts tomorrow - ${bookingData.referenceNumber}`,
    html,
  });
}

/**
 * Send booking cancellation email
 */
export async function sendCancellationEmail(
  email: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    vehicleName: string;
    refundAmount: number;
    cancellationReason?: string;
  },
): Promise<boolean> {
  const { BookingCancellationEmail } =
    await import("@/emails/booking-cancellation");

  const html = await renderEmail(BookingCancellationEmail(bookingData));

  return sendEmail({
    to: email,
    subject: `Booking Cancelled - ${bookingData.referenceNumber}`,
    html,
  });
}

/**
 * Send review request email after booking completion
 */
export async function sendReviewRequest(
  email: string,
  bookingData: {
    referenceNumber: string;
    customerName: string;
    vehicleName: string;
    reviewUrl: string;
  },
): Promise<boolean> {
  const { ReviewRequestEmail } = await import("@/emails/review-request");

  const html = await renderEmail(ReviewRequestEmail(bookingData));

  return sendEmail({
    to: email,
    subject: `How was your experience? - ${bookingData.referenceNumber}`,
    html,
  });
}

/**
 * Send ticket status update email
 * Requirements: 18.7
 */
export async function sendTicketStatusUpdate(
  email: string,
  customerName: string,
  subject: string,
  status: string,
): Promise<boolean> {
  const { TicketStatusUpdateEmail } =
    await import("@/emails/ticket-status-update");

  const html = await renderEmail(
    TicketStatusUpdateEmail({
      customerName,
      subject,
      status,
    }),
  );

  return sendEmail({
    to: email,
    subject: `Support Ticket Update: ${subject}`,
    html,
  });
}

/**
 * Send new support ticket notification to admin
 */
export async function sendNewTicketNotificationToAdmin(
  ticketData: {
    ticketId: string;
    subject: string;
    description: string;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    priority: string;
  },
): Promise<boolean> {
  const adminEmail = process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL;

  if (!adminEmail) {
    console.warn("SUPPORT_EMAIL not configured. Admin will not be notified.");
    return false;
  }

  const { NewSupportTicketEmail } = await import("@/emails/new-support-ticket");

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const ticketUrl = `${siteUrl}/admin/support?ticket=${ticketData.ticketId}`;

  const html = await renderEmail(
    NewSupportTicketEmail({
      ...ticketData,
      ticketUrl,
    }),
  );

  return sendEmail({
    to: adminEmail,
    subject: `[${ticketData.priority.toUpperCase()}] New Support Ticket: ${ticketData.subject}`,
    html,
  });
}

/**
 * EmailService class for organized email operations
 */
export class EmailService {
  static async sendBookingConfirmation(
    email: string,
    bookingData: {
      referenceNumber: string;
      customerName: string;
      vehicleName: string;
      startDate: string;
      endDate: string;
      totalAmount: number;
      dashboardUrl: string;
    },
  ): Promise<boolean> {
    return sendBookingConfirmation(email, bookingData);
  }

  static async sendBookingReminder(
    email: string,
    bookingData: {
      referenceNumber: string;
      customerName: string;
      vehicleName: string;
      startDate: string;
      pickupLocation: string;
      dashboardUrl: string;
    },
  ): Promise<boolean> {
    return sendBookingReminder(email, bookingData);
  }

  static async sendCancellationEmail(
    email: string,
    bookingData: {
      referenceNumber: string;
      customerName: string;
      vehicleName: string;
      refundAmount: number;
      cancellationReason?: string;
    },
  ): Promise<boolean> {
    return sendCancellationEmail(email, bookingData);
  }

  static async sendReviewRequest(
    email: string,
    bookingData: {
      referenceNumber: string;
      customerName: string;
      vehicleName: string;
      reviewUrl: string;
    },
  ): Promise<boolean> {
    return sendReviewRequest(email, bookingData);
  }

  static async sendTicketStatusUpdate(
    email: string,
    customerName: string,
    subject: string,
    status: string,
  ): Promise<boolean> {
    return sendTicketStatusUpdate(email, customerName, subject, status);
  }
}
