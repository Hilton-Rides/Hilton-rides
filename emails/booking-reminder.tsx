import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
  Hr,
  Link,
} from "@react-email/components";
import * as React from "react";

interface BookingReminderEmailProps {
  referenceNumber: string;
  customerName: string;
  vehicleName: string;
  startDate: string;
  pickupLocation: string;
  dashboardUrl: string;
}

export const BookingReminderEmail = ({
  referenceNumber = "HR-2024-001",
  customerName = "John Doe",
  vehicleName = "Mercedes-Benz S-Class",
  startDate = "January 15, 2024 at 10:00 AM",
  pickupLocation = "Transcorp Hilton Hotel Abuja",
  dashboardUrl = "https://hilton-rides.com/dashboard",
}: BookingReminderEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>
        Your luxury vehicle pickup is tomorrow - {referenceNumber}
      </Preview>
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Heading style={heading}>Hilton Rides</Heading>
            <Text style={tagline}>Premium Luxury Car Rental</Text>
          </Section>

          {/* Reminder Message */}
          <Section style={reminderSection}>
            <Text style={reminderIcon}>🔔</Text>
            <Heading style={reminderHeading}>
              Your Booking Starts Tomorrow!
            </Heading>
            <Text style={reminderText}>
              Hello {customerName}, this is a friendly reminder that your luxury
              vehicle will be ready for pickup tomorrow.
            </Text>
          </Section>

          {/* Booking Summary */}
          <Section style={detailsSection}>
            <Heading style={sectionHeading}>Booking Summary</Heading>

            <Section style={detailRow}>
              <Text style={detailLabel}>Reference Number</Text>
              <Text style={detailValue}>{referenceNumber}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Vehicle</Text>
              <Text style={detailValue}>{vehicleName}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Pickup Time</Text>
              <Text style={detailValue}>{startDate}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Pickup Location</Text>
              <Text style={detailValue}>{pickupLocation}</Text>
            </Section>
          </Section>

          {/* Important Information */}
          <Section style={infoSection}>
            <Heading style={sectionHeading}>What to Bring</Heading>
            <Text style={infoText}>
              • Valid driver's license
              <br />
              • Booking reference number
              <br />
              • Payment confirmation
              <br />• Government-issued ID
            </Text>
          </Section>

          {/* CTA Button */}
          <Section style={buttonSection}>
            <Link href={dashboardUrl} style={button}>
              View Full Details
            </Link>
          </Section>

          {/* Contact Section */}
          <Section style={contactSection}>
            <Text style={contactText}>
              <strong>Need to make changes?</strong>
              <br />
              Contact our concierge team via WhatsApp or call us at +234 XXX XXX
              XXXX
            </Text>
          </Section>

          {/* Footer */}
          <Section style={footer}>
            <Text style={footerText}>
              We look forward to serving you with excellence.
            </Text>
            <Hr style={footerDivider} />
            <Text style={footerCopyright}>
              © 2024 Hilton Rides. All rights reserved.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
};

export default BookingReminderEmail;

// Styles with luxury aesthetic
const main = {
  backgroundColor: "#F5F0E1",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "40px 20px",
  maxWidth: "600px",
  backgroundColor: "#FFFFFF",
};

const header = {
  textAlign: "center" as const,
  padding: "30px 0",
  borderBottom: "2px solid #D4AF37",
};

const heading = {
  fontSize: "32px",
  fontWeight: "700",
  color: "#000000",
  margin: "0",
  letterSpacing: "2px",
};

const tagline = {
  fontSize: "14px",
  color: "#666666",
  margin: "8px 0 0 0",
  letterSpacing: "1px",
};

const reminderSection = {
  textAlign: "center" as const,
  padding: "40px 20px",
};

const reminderIcon = {
  fontSize: "48px",
  margin: "0",
};

const reminderHeading = {
  fontSize: "24px",
  fontWeight: "600",
  color: "#000000",
  margin: "16px 0 8px 0",
};

const reminderText = {
  fontSize: "16px",
  color: "#666666",
  lineHeight: "24px",
  margin: "0",
};

const detailsSection = {
  padding: "30px 20px",
  backgroundColor: "#FAFAFA",
  borderRadius: "8px",
  margin: "20px 0",
};

const sectionHeading = {
  fontSize: "18px",
  fontWeight: "600",
  color: "#000000",
  margin: "0 0 20px 0",
};

const detailRow = {
  display: "flex" as const,
  justifyContent: "space-between" as const,
  padding: "12px 0",
};

const detailLabel = {
  fontSize: "14px",
  color: "#666666",
  margin: "0",
};

const detailValue = {
  fontSize: "14px",
  fontWeight: "600",
  color: "#000000",
  margin: "0",
  textAlign: "right" as const,
};

const infoSection = {
  padding: "20px",
  margin: "20px 0",
  backgroundColor: "#FFF9E6",
  borderLeft: "4px solid #D4AF37",
  borderRadius: "4px",
};

const infoText = {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "24px",
  margin: "8px 0 0 0",
};

const buttonSection = {
  textAlign: "center" as const,
  padding: "30px 0",
};

const button = {
  backgroundColor: "#D4AF37",
  color: "#000000",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  padding: "14px 40px",
  borderRadius: "4px",
  display: "inline-block",
  letterSpacing: "0.5px",
};

const contactSection = {
  padding: "20px",
  textAlign: "center" as const,
  backgroundColor: "#F9F9F9",
  borderRadius: "8px",
  margin: "20px 0",
};

const contactText = {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "22px",
  margin: "0",
};

const footer = {
  padding: "30px 20px",
  textAlign: "center" as const,
};

const footerText = {
  fontSize: "13px",
  color: "#999999",
  lineHeight: "20px",
  margin: "0",
};

const footerDivider = {
  borderColor: "#E0E0E0",
  margin: "20px 0",
};

const footerCopyright = {
  fontSize: "12px",
  color: "#CCCCCC",
  margin: "0",
};
