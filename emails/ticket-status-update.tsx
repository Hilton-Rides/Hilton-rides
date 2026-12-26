/**
 * Ticket Status Update Email Template
 * Requirements: 18.7
 */

import * as React from "react";

interface TicketStatusUpdateEmailProps {
  customerName: string;
  subject: string;
  status: string;
}

export function TicketStatusUpdateEmail({
  customerName,
  subject,
  status,
}: TicketStatusUpdateEmailProps) {
  const statusLabels: Record<string, string> = {
    open: "Open",
    in_progress: "In Progress",
    resolved: "Resolved",
    closed: "Closed",
  };

  const statusLabel = statusLabels[status] || status;

  return (
    <html>
      <head>
        <style>{`
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            background: linear-gradient(135deg, #000000 0%, #1a1a1a 100%);
            color: #D4AF37;
            padding: 30px;
            text-align: center;
            border-radius: 8px 8px 0 0;
          }
          .content {
            background: #ffffff;
            padding: 30px;
            border: 1px solid #e0e0e0;
            border-top: none;
          }
          .status-badge {
            display: inline-block;
            padding: 8px 16px;
            background: #D4AF37;
            color: #000000;
            border-radius: 4px;
            font-weight: bold;
            margin: 10px 0;
          }
          .footer {
            background: #f5f5f5;
            padding: 20px;
            text-align: center;
            font-size: 12px;
            color: #666;
            border-radius: 0 0 8px 8px;
          }
          .button {
            display: inline-block;
            padding: 12px 24px;
            background: #D4AF37;
            color: #000000;
            text-decoration: none;
            border-radius: 4px;
            font-weight: bold;
            margin: 20px 0;
          }
        `}</style>
      </head>
      <body>
        <div className="header">
          <h1 style={{ margin: 0, fontSize: "28px" }}>Hilton Rides</h1>
          <p style={{ margin: "10px 0 0 0", color: "#F5F0E1" }}>
            Support Ticket Update
          </p>
        </div>

        <div className="content">
          <p>Dear {customerName},</p>

          <p>Your support ticket has been updated. Here are the details:</p>

          <div
            style={{
              margin: "20px 0",
              padding: "15px",
              background: "#f9f9f9",
              borderRadius: "4px",
            }}
          >
            <p style={{ margin: "5px 0" }}>
              <strong>Subject:</strong> {subject}
            </p>
            <p style={{ margin: "5px 0" }}>
              <strong>New Status:</strong>{" "}
              <span className="status-badge">{statusLabel}</span>
            </p>
          </div>

          {status === "resolved" && (
            <p>
              Your issue has been resolved. If you have any further questions or
              concerns, please don't hesitate to reach out to us.
            </p>
          )}

          {status === "closed" && (
            <p>
              This ticket has been closed. If you need further assistance,
              please submit a new support ticket.
            </p>
          )}

          {status === "in_progress" && (
            <p>
              Our support team is actively working on your request. We'll keep
              you updated on the progress.
            </p>
          )}

          <p>
            Thank you for choosing Hilton Rides. We're committed to providing
            you with exceptional service.
          </p>

          <p style={{ marginTop: "30px" }}>
            Best regards,
            <br />
            <strong>Hilton Rides Support Team</strong>
          </p>
        </div>

        <div className="footer">
          <p>
            Transcorp Hilton Hotel Abuja
            <br />1 Aguiyi Ironsi Street, Maitama, Abuja, Nigeria
          </p>
          <p style={{ marginTop: "10px" }}>
            © {new Date().getFullYear()} Hilton Rides. All rights reserved.
          </p>
        </div>
      </body>
    </html>
  );
}

export default TicketStatusUpdateEmail;
