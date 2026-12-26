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

interface BookingCancellationEmailProps {
  referenceNumber: string;
  customerName: string;
  vehicleName: string;
  refundAmount: number;
  cancellationReason?: string;
}

export const BookingCancellationEmail = ({
  referenceNumber = "HR-2024-001",
  customerName = "John Doe",
  vehicleName = "Mercedes-Benz S-Class",
  refundAmount = 450000,
  cancellationReason,
}: BookingCancellationEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>Your booking has been cancelled - {referenceNumber}</Preview>
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Heading style={heading}>Hilton Rides</Heading>
            <Text style={tagline}>Premium Luxury Car Rental</Text>
          </Section>

          {/* Cancellation Message */}
          <Section style={cancellationSection}>
            <Text style={cancellationIcon}>✕</Text>
            <Heading style={cancellationHeading}>Booking Cancelled</Heading>
            <Text style={cancellationText}>
              Hello {customerName}, your booking has been successfully cancelled
              as requested.
            </Text>
          </Section>

          {/* Cancellation Details */}
          <Section style={detailsSection}>
            <Heading style={sectionHeading}>Cancellation Details</Heading>

            <Section style={detailRow}>
              <Text style={detailLabel}>Reference Number</Text>
              <Text style={detailValue}>{referenceNumber}</Text>
            </Section>

            <Section style={detailRow}>
              <Text style={detailLabel}>Vehicle</Text>
              <Text style={detailValue}>{vehicleName}</Text>
            </Section>

            {cancellationReason && (
              <Section style={detailRow}>
                <Text style={detailLabel}>Reason</Text>
                <Text style={detailValue}>{cancellationReason}</Text>
              </Section>
            )}

            <Hr style={divider} />

            <Section style={detailRow}>
              <Text style={totalLabel}>Refund Amount</Text>
              <Text style={totalValue}>₦{refundAmount.toLocaleString()}</Text>
            </Section>
          </Section>

          {/* Refund Information */}
          <Section style={infoSection}>
            <Heading style={sectionHeading}>Refund Processing</Heading>
            <Text style={infoText}>
              Your refund of ₦{refundAmount.toLocaleString()} will be processed
              within 5-7 business days. The amount will be credited back to your
              original payment method.
            </Text>
          </Section>

          {/* Rebook Section */}
          <Section style={rebookSection}>
            <Heading style={sectionHeading}>
              We'd Love to Serve You Again
            </Heading>
            <Text style={rebookText}>
              We're sorry to see this booking cancelled. If you'd like to make a
              new reservation, we're here to help you find the perfect luxury
              vehicle for your needs.
            </Text>
            <Section style={buttonSection}>
              <Link
                href={`${process.env.NEXT_PUBLIC_SITE_URL}/vehicles`}
                style={button}
              >
                Browse Vehicles
              </Link>
            </Section>
          </Section>

          {/* Footer */}
          <Section style={footer}>
            <Text style={footerText}>
              Questions about your cancellation? Contact our support team at
              support@hilton-rides.com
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

export default BookingCancellationEmail;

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

const cancellationSection = {
  textAlign: "center" as const,
  padding: "40px 20px",
};

const cancellationIcon = {
  fontSize: "48px",
  color: "#999999",
  margin: "0",
};

const cancellationHeading = {
  fontSize: "24px",
  fontWeight: "600",
  color: "#000000",
  margin: "16px 0 8px 0",
};

const cancellationText = {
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
  backgroundColor: "#FFF9E6",
  borderLeft: "4px solid #D4AF37",
  borderRadius: "4px",
};

const infoText = {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "22px",
  margin: "8px 0 0 0",
};

const rebookSection = {
  padding: "30px 20px",
  textAlign: "center" as const,
  backgroundColor: "#F9F9F9",
  borderRadius: "8px",
  margin: "20px 0",
};

const rebookText = {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "22px",
  margin: "8px 0 0 0",
};

const buttonSection = {
  textAlign: "center" as const,
  padding: "20px 0 0 0",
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
