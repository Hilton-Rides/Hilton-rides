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

interface BookingConfirmationEmailProps {
  referenceNumber: string;
  customerName: string;
  vehicleName: string;
  startDate: string;
  endDate: string;
  totalAmount: number;
  dashboardUrl: string;
}

export const BookingConfirmationEmail = ({
  referenceNumber = "HR-2024-001",
  vehicleName = "Mercedes-Benz S-Class",
  startDate = "January 15, 2024",
  endDate = "January 20, 2024",
  totalAmount = 450000,
  dashboardUrl = "https://hilton-rides.com/dashboard",
}: BookingConfirmationEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>
        Your luxury vehicle booking has been confirmed - {referenceNumber}
      </Preview>
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Heading style={heading}>Hilton Rides</Heading>
            <Text style={tagline}>Premium Luxury Car Rental</Text>
          </Section>

          {/* Success Message */}
          <Section style={successSection}>
            <Text style={successIcon}>✓</Text>
            <Heading style={successHeading}>Booking Confirmed!</Heading>
            <Text style={successText}>
              Thank you for choosing Hilton Rides. Your luxury vehicle is
              reserved and ready for you.
            </Text>
          </Section>

          {/* Booking Details */}
          <Section style={detailsSection}>
            <Heading style={sectionHeading}>Booking Details</Heading>

            <Section style={detailRow}>
              <Text style={detailLabel}>Reference Number</Text>
              <Text style={detailValue}>{referenceNumber}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Vehicle</Text>
              <Text style={detailValue}>{vehicleName}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Pickup Date</Text>
              <Text style={detailValue}>{startDate}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Return Date</Text>
              <Text style={detailValue}>{endDate}</Text>
            </Section>

            <Hr style={divider} />

            <Section style={detailRow}>
              <Text style={totalLabel}>Total Amount</Text>
              <Text style={totalValue}>₦{totalAmount.toLocaleString()}</Text>
            </Section>
          </Section>

          {/* Pickup Information */}
          <Section style={infoSection}>
            <Heading style={sectionHeading}>Pickup Location</Heading>
            <Text style={infoText}>
              Transcorp Hilton Hotel Abuja
              <br />
              1 Aguiyi Ironsi Street
              <br />
              Maitama, Abuja, Nigeria
            </Text>
          </Section>

          {/* CTA Button */}
          <Section style={buttonSection}>
            <Link href={dashboardUrl} style={button}>
              View Booking Details
            </Link>
          </Section>

          {/* Footer */}
          <Section style={footer}>
            <Text style={footerText}>
              Need assistance? Contact our concierge team via WhatsApp or email
              us at support@hilton-rides.com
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

export default BookingConfirmationEmail;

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

const successSection = {
  textAlign: "center" as const,
  padding: "40px 20px",
};

const successIcon = {
  fontSize: "48px",
  color: "#D4AF37",
  margin: "0",
};

const successHeading = {
  fontSize: "24px",
  fontWeight: "600",
  color: "#000000",
  margin: "16px 0 8px 0",
};

const successText = {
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

const divider = {
  borderColor: "#E0E0E0",
  margin: "16px 0",
};

const totalLabel = {
  fontSize: "16px",
  fontWeight: "600",
  color: "#000000",
  margin: "0",
};

const totalValue = {
  fontSize: "20px",
  fontWeight: "700",
  color: "#D4AF37",
  margin: "0",
  textAlign: "right" as const,
};

const infoSection = {
  padding: "20px",
  margin: "20px 0",
};

const infoText = {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "22px",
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
