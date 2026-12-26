"use server";

/**
 * Notifications Server Actions
 * Requirements: 44.1-44.9
 */

import { createClient } from "@/lib/supabase/server";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type NotificationType =
  | "booking_created"
  | "booking_confirmed"
  | "booking_cancelled"
  | "payment_received"
  | "payment_failed"
  | "support_ticket_created"
  | "support_ticket_updated"
  | "maintenance_scheduled";

export interface AdminNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  resource_id: string;
  resource_type: string;
  created_at: string;
  read: boolean;
}

/**
 * Get all admin notifications
 * Requirements: 44.1, 44.2, 44.3, 44.4, 44.5, 44.6, 44.8
 */
export async function getAllNotifications(filters?: {
  type?: NotificationType;
  unreadOnly?: boolean;
}): Promise<ActionResult<{ notifications: AdminNotification[] }>> {
  try {
    const supabase = await createClient();
    const notifications: AdminNotification[] = [];

    // Fetch recent bookings (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: bookings } = await supabase
      .from("bookings")
      .select("id, reference_number, status, created_at, updated_at")
      .gte("created_at", sevenDaysAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(50);

    if (bookings) {
      bookings.forEach((booking: any) => {
        // Booking created notification
        notifications.push({
          id: `booking-created-${booking.id}`,
          type: "booking_created",
          title: "New Booking Created",
          message: `Booking ${booking.reference_number} has been created`,
          resource_id: booking.id,
          resource_type: "booking",
          created_at: booking.created_at,
          read: false,
        });

        // Booking status change notifications
        if (booking.status === "confirmed") {
          notifications.push({
            id: `booking-confirmed-${booking.id}`,
            type: "booking_confirmed",
            title: "Booking Confirmed",
            message: `Booking ${booking.reference_number} has been confirmed`,
            resource_id: booking.id,
            resource_type: "booking",
            created_at: booking.updated_at,
            read: false,
          });
        } else if (booking.status === "cancelled") {
          notifications.push({
            id: `booking-cancelled-${booking.id}`,
            type: "booking_cancelled",
            title: "Booking Cancelled",
            message: `Booking ${booking.reference_number} has been cancelled`,
            resource_id: booking.id,
            resource_type: "booking",
            created_at: booking.updated_at,
            read: false,
          });
        }
      });
    }

    // Fetch recent webhooks (payment events)
    const { data: webhooks } = await supabase
      .from("webhooks")
      .select("id, provider, event_type, verified, created_at, booking_id")
      .gte("created_at", sevenDaysAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(50);

    if (webhooks) {
      webhooks.forEach((webhook: any) => {
        const type = webhook.verified ? "payment_received" : "payment_failed";
        notifications.push({
          id: `webhook-${webhook.id}`,
          type,
          title: webhook.verified ? "Payment Received" : "Payment Failed",
          message: `${webhook.provider} payment ${webhook.event_type}`,
          resource_id: webhook.booking_id || webhook.id,
          resource_type: "payment",
          created_at: webhook.created_at,
          read: false,
        });
      });
    }

    // Fetch recent support tickets
    const { data: tickets } = await supabase
      .from("support_tickets")
      .select("id, subject, status, created_at, updated_at")
      .gte("created_at", sevenDaysAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(50);

    if (tickets) {
      tickets.forEach((ticket: any) => {
        // Ticket created notification
        notifications.push({
          id: `ticket-created-${ticket.id}`,
          type: "support_ticket_created",
          title: "New Support Ticket",
          message: `Support ticket: ${ticket.subject}`,
          resource_id: ticket.id,
          resource_type: "support_ticket",
          created_at: ticket.created_at,
          read: false,
        });

        // Ticket updated notification (if updated after creation)
        if (ticket.updated_at !== ticket.created_at) {
          notifications.push({
            id: `ticket-updated-${ticket.id}`,
            type: "support_ticket_updated",
            title: "Support Ticket Updated",
            message: `Ticket status: ${ticket.status}`,
            resource_id: ticket.id,
            resource_type: "support_ticket",
            created_at: ticket.updated_at,
            read: false,
          });
        }
      });
    }

    // Fetch recent maintenance records
    const { data: maintenance } = await supabase
      .from("maintenance_records")
      .select("id, maintenance_type, status, created_at")
      .gte("created_at", sevenDaysAgo.toISOString())
      .order("created_at", { ascending: false })
      .limit(50);

    if (maintenance) {
      maintenance.forEach((record: any) => {
        notifications.push({
          id: `maintenance-${record.id}`,
          type: "maintenance_scheduled",
          title: "Maintenance Scheduled",
          message: `${record.maintenance_type} - ${record.status}`,
          resource_id: record.id,
          resource_type: "maintenance",
          created_at: record.created_at,
          read: false,
        });
      });
    }

    // Sort all notifications by created_at (most recent first)
    notifications.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    // Apply filters
    let filteredNotifications = notifications;

    if (filters?.type) {
      filteredNotifications = filteredNotifications.filter(
        (n) => n.type === filters.type,
      );
    }

    if (filters?.unreadOnly) {
      filteredNotifications = filteredNotifications.filter((n) => !n.read);
    }

    return {
      success: true,
      data: { notifications: filteredNotifications },
    };
  } catch (error) {
    console.error("Error in getAllNotifications:", error);
    return { success: false, error: "Failed to fetch notifications" };
  }
}

/**
 * Get unread notification count
 * Requirements: 44.9
 */
export async function getUnreadNotificationCount(): Promise<
  ActionResult<{ count: number }>
> {
  try {
    const result = await getAllNotifications({ unreadOnly: true });

    if (result.success && result.data) {
      return {
        success: true,
        data: { count: result.data.notifications.length },
      };
    }

    return { success: false, error: "Failed to get unread count" };
  } catch (error) {
    console.error("Error in getUnreadNotificationCount:", error);
    return { success: false, error: "Failed to get unread count" };
  }
}
