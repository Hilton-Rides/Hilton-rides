/**
 * New Support Ticket Email Template
 * Notifies admin when a new support ticket is submitted
 */

import * as React from "react";

interface NewSupportTicketEmailProps {
  ticketId: string;
  subject: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  priority: string;
  ticketUrl: string;
}

export function NewSupportTicketEmail({
  ticketId,
  subject,
  description,
  customerName,
  customerEmail,
  customerPhone,
  priority,
  ticketUrl,
}: NewSupportTicketEmailProps) {
  const priorityColors: Record<string, string> = {
    low: "#28a745",
    medium: "#ffc107",
    high: "#fd7e14",
    urgent: "#dc3545",
  };

  const priorityLabels: Record<string, string> = {
    low: "Low",
    medium: "Medium",
    high: "High",
    urgent: "Urgent",
  };

  const bgColor = priorityColors[priority] || priorityColors.medium;
  const priorityLabel = priorityLabels[priority] || priority;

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
          .priority-badge {
            display: inline-block;
            padding: 6px 12px;
            color: #000;
            border-radius: 4px;
            font-weight: bold;
            font-size: 12px;
            text-transform: uppercase;
          }
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
            margin: 20px 0;
          }
          .info-item {
            background: #f9f9f9;
            padding: 15px;
            border-radius: 4px;
          }
          .info-label {
            font-size: 12px;
            color: #666;
            text-transform: uppercase;
            margin-bottom: 5px;
          }
          .info-value {
            font-weight: 500;
            color: #333;
          }
          .description-box {
            background: #f9f9f9;
            padding: 20px;
            border-radius: 4px;
            margin: 20px 0;
            white-space: pre-wrap;
            font-size: 14px;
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
          .footer {
            background: #f5f5f5;
            padding: 20px;
            text-align: center;
            font-size: 12px;
            color: #666;
            border-radius: 0 0 8px 8px;
          }
        `}</style>
      </head>
      <body>
        <div className="header">
          <h1 style={{ margin: 0, fontSize: "28px" }}>Hilton Rides</h1>
          <p style={{ margin: "10px 0 0 0", color: "#F5F0E1" }}>
            New Support Ticket Received
          </p>
        </div>

        <div className="content">
          <p>Hello Admin,</p>

          <p>
            A new support ticket has been submitted and requires your attention.
          </p>

          <div className="info-grid">
            <div className="info-item">
              <div className="info-label">Ticket ID</div>
              <div className="info-value">{ticketId.slice(0, 8)}...</div>
            </div>
            <div className="info-item">
              <div className="info-label">Priority</div>
              <div
                className="info-value"
                style={{ backgroundColor: bgColor, padding: "4px 8px", borderRadius: "4px", display: "inline-block" }}
              >
                {priorityLabel}
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Customer Name</div>
              <div className="info-value">{customerName}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Email</div>
              <div className="info-value">{customerEmail}</div>
            </div>
            {customerPhone && (
              <div className="info-item">
                <div className="info-label">Phone</div>
                <div className="info-value">{customerPhone}</div>
              </div>
            )}
          </div>

          <div className="info-item" style={{ marginTop: "20px" }}>
            <div className="info-label">Subject</div>
            <div className="info-value" style={{ fontSize: "16px" }}>{subject}</div>
          </div>

          <div className="description-box">
            <div className="info-label" style={{ marginBottom: "10px" }}>Message</div>
            {description}
          </div>

          <center>
            <a href={ticketUrl} className="button">
              View Ticket in Admin Panel
            </a>
          </center>

          <p style={{ marginTop: "30px" }}>
            Best regards,
            <br />
            <strong>Hilton Rides System</strong>
          </p>
        </div>

        <div className="footer">
          <p>
            This is an automated notification from Hilton Rides.
            <br />
            Please do not reply to this email.
          </p>
        </div>
      </body>
    </html>
  );
}

export default NewSupportTicketEmail;