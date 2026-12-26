/**
 * Guest booking email: reference plus access link (Requirement 21.3).
 *
 * The token is placed in the URL fragment (#token=...), which browsers do not
 * send to servers, so it stays out of access logs and Referer headers. The
 * guest page reads it client-side and posts it in a request body.
 */
import "server-only";
import { sendEmail } from "@/lib/services/email.service";
import type { GuestContact } from "./contact";

export const GUEST_BOOKING_PATH = "/guest/booking";

export function buildGuestAccessLink(reference: string, token: string, siteUrl?: string): string {
  const base = (siteUrl ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${GUEST_BOOKING_PATH}?ref=${encodeURIComponent(reference)}#token=${token}`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Best effort: the booking already exists, so a send failure is logged, not thrown. */
export async function sendGuestBookingEmail(
  contact: GuestContact,
  reference: string,
  token: string,
): Promise<boolean> {
  try {
    const link = buildGuestAccessLink(reference, token);
    const html = `<p>Hello ${escapeHtml(contact.fullName)},</p>
<p>Your Hilton Rides booking reference is <strong>${escapeHtml(reference)}</strong>.</p>
<p>Use this private link to view, pay for, download documents for, or cancel your booking:</p>
<p><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>
<p>Anyone with this link can manage the booking, so please do not share it.</p>`;
    return await sendEmail({
      to: contact.email,
      subject: `Your booking ${reference}`,
      html,
      text: `Booking reference: ${reference}\nManage your booking: ${link}`,
    });
  } catch (error) {
    console.error("Failed to send guest booking email:", error);
    return false;
  }
}
