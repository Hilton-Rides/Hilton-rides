/**
 * Booking Export Utilities
 * Functions for generating PDF receipts and ICS calendar files
 * Requirements: 42.5, 42.9
 */

import type { Booking, Vehicle, Profile } from "@/types/database.types";
import { formatDate, formatNaira } from "@/lib/format/locale";

/**
 * Generate ICS calendar file for a booking
 * Requirements: 42.9
 */
export function generateICSFile(
  booking: Booking & { vehicle?: Vehicle; customer?: Profile },
): string {
  const startDate = new Date(booking.start_date);
  const endDate = new Date(booking.end_date);

  // Format dates for ICS (YYYYMMDDTHHMMSSZ)
  const formatICSDate = (date: Date): string => {
    return date
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  };

  const vehicleName = booking.vehicle
    ? `${booking.vehicle.brand} ${booking.vehicle.model}`
    : "Vehicle";

  const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Hilton-Rides//Booking//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:${booking.id}@hilton-rides.com
DTSTAMP:${formatICSDate(new Date())}
DTSTART:${formatICSDate(startDate)}
DTEND:${formatICSDate(endDate)}
SUMMARY:Hilton-Rides: ${vehicleName}
DESCRIPTION:Booking Reference: ${booking.reference_number}\\nVehicle: ${vehicleName}\\nPickup: Transcorp Hilton Hotel Abuja\\n\\nView booking details: https://hilton-rides.com/dashboard
LOCATION:Transcorp Hilton Hotel Abuja, 1 Aguiyi Ironsi Street, Maitama, Abuja
STATUS:CONFIRMED
SEQUENCE:0
BEGIN:VALARM
TRIGGER:-PT24H
ACTION:DISPLAY
DESCRIPTION:Reminder: Your ${vehicleName} rental starts tomorrow
END:VALARM
END:VEVENT
END:VCALENDAR`;

  return icsContent;
}

/**
 * Download ICS file
 * Requirements: 42.9
 */
export function downloadICSFile(
  booking: Booking & { vehicle?: Vehicle; customer?: Profile },
): void {
  const icsContent = generateICSFile(booking);
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `hilton-rides-${booking.reference_number}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate PDF receipt (simplified version - would use a library like jsPDF in production)
 * Requirements: 42.5
 */
export function generatePDFReceipt(
  booking: Booking & { vehicle?: Vehicle; customer?: Profile },
): void {
  // For now, open a print-friendly page
  // In production, this would use jsPDF or similar library
  const vehicleName = booking.vehicle
    ? `${booking.vehicle.brand} ${booking.vehicle.model}`
    : "Vehicle";

  const receiptHTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Receipt - ${booking.reference_number}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      max-width: 800px;
      margin: 40px auto;
      padding: 20px;
      color: #000;
    }
    .header {
      text-align: center;
      border-bottom: 3px solid #D4AF37;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .logo {
      font-size: 32px;
      font-weight: bold;
      color: #D4AF37;
      margin-bottom: 10px;
    }
    .receipt-info {
      display: flex;
      justify-content: space-between;
      margin-bottom: 30px;
    }
    .section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 18px;
      font-weight: bold;
      color: #D4AF37;
      margin-bottom: 10px;
      border-bottom: 1px solid #ddd;
      padding-bottom: 5px;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }
    .info-label {
      font-weight: 600;
      color: #666;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 15px 0;
      font-size: 20px;
      font-weight: bold;
      border-top: 2px solid #D4AF37;
      margin-top: 20px;
    }
    .footer {
      text-align: center;
      margin-top: 50px;
      padding-top: 20px;
      border-top: 1px solid #ddd;
      color: #666;
      font-size: 12px;
    }
    @media print {
      body {
        margin: 0;
      }
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">HILTON-RIDES</div>
    <div>Transcorp Hilton Hotel Abuja</div>
    <div>1 Aguiyi Ironsi Street, Maitama, Abuja</div>
  </div>

  <div class="receipt-info">
    <div>
      <strong>Receipt</strong><br>
      Reference: ${booking.reference_number}<br>
      Date: ${formatDate(new Date().toISOString())}
    </div>
    <div style="text-align: right;">
      <strong>Customer</strong><br>
      ${booking.customer?.full_name || "Guest"}<br>
      ${booking.customer?.email || ""}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Booking Details</div>
    <div class="info-row">
      <span class="info-label">Vehicle:</span>
      <span>${vehicleName}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Pickup Date:</span>
      <span>${formatDate(booking.start_date)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Return Date:</span>
      <span>${formatDate(booking.end_date)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Status:</span>
      <span style="text-transform: capitalize;">${booking.status}</span>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Payment Summary</div>
    <div class="info-row">
      <span class="info-label">Base Price:</span>
      <span>${formatNaira(booking.base_price)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Extras:</span>
      <span>${formatNaira(booking.extras_price)}</span>
    </div>
    ${
      booking.loyalty_discount > 0
        ? `
    <div class="info-row">
      <span class="info-label">Loyalty Discount:</span>
      <span>-${formatNaira(booking.loyalty_discount)}</span>
    </div>
    `
        : ""
    }
    <div class="total-row">
      <span>Total Amount:</span>
      <span>${formatNaira(booking.total_amount)}</span>
    </div>
  </div>

  <div class="footer">
    <p>Thank you for choosing Hilton-Rides</p>
    <p>For support, contact us at support@hilton-rides.com or +234 (0) 9 461 5000</p>
  </div>

  <div class="no-print" style="text-align: center; margin-top: 30px;">
    <button onclick="window.print()" style="padding: 12px 24px; background: #D4AF37; color: #000; border: none; border-radius: 4px; font-weight: bold; cursor: pointer;">
      Print Receipt
    </button>
    <button onclick="window.close()" style="padding: 12px 24px; background: #666; color: #fff; border: none; border-radius: 4px; font-weight: bold; cursor: pointer; margin-left: 10px;">
      Close
    </button>
  </div>
</body>
</html>
  `;

  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.document.write(receiptHTML);
    printWindow.document.close();
  }
}

/**
 * Get cancellation policy text
 * Requirements: 42.8
 */
export function getCancellationPolicy(): string {
  return `
Cancellation Policy:

• Full Refund: Cancellations made 48 hours or more before pickup receive a 100% refund.

• Partial Refund: Cancellations made within 48 hours of pickup are subject to a 50% cancellation fee.

• No Refund: No-shows or cancellations after pickup time are non-refundable.

• Loyalty Points: If loyalty points were used for the booking, they will be refunded to your account upon cancellation.

• Processing Time: Refunds are processed within 5-7 business days to the original payment method.

For questions about our cancellation policy, please contact our support team.
  `.trim();
}
