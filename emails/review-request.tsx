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

interface ReviewRequestEmailProps {
  referenceNumber: string;
  customerName: string;
  vehicleName: string;
  reviewUrl: string;
}

export const ReviewRequestEmail = ({
  referenceNumber = "HR-2024-001",
  customerName = "John Doe",
  vehicleName = "Mercedes-Benz S-Class",
  reviewUrl = "https://hilton-rides.com/dashboard",
}: ReviewRequestEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>How was your experience with {vehicleName}?</Preview>
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Heading style={heading}>Hilton Rides</Heading>
            <Text style={tagline}>Premium Luxury Car Rental</Text>
          </Section>

          {/* Thank You Message */}
          <Section style={thankYouSection}>
            <Text style={thankYouIcon}>⭐</Text>
            <Heading style={thankYouHeading}>
              Thank You for Choosing Us!
            </Heading>
            <Text style={thankYouText}>
              Hello {customerName}, we hope you enjoyed your experience with the{" "}
              {vehicleName}. Your feedback helps us maintain our commitment to
              excellence.
            </Text>
          </Section>

          {/* Booking Reference */}
          <Section style={referenceSection}>
            <Text style={referenceLabel}>Booking Reference</Text>
            <Text style={referenceValue}>{referenceNumber}</Text>
          </Section>

          {/* Review Request */}
          <Section style={reviewSection}>
            <Heading style={sectionHeading}>Share Your Experience</Heading>
            <Text style={reviewText}>
              We'd love to hear about your journey. Your review takes just a
              minute and helps other guests make informed decisions while
              helping us improve our service.
            </Text>

            {/* Star Rating Preview */}
            <Section style={starsSection}>
              <Text style={starsText}>⭐ ⭐ ⭐ ⭐ ⭐</Text>
              <Text style={starsLabel}>Rate your experience</Text>
            </Section>

            {/* CTA Button */}
            <Section style={buttonSection}>
              <Link href={reviewUrl} style={button}>
                Write a Review
              </Link>
            </Section>
          </Section>

          {/* Benefits Section */}
          <Section style={benefitsSection}>
            <Heading style={sectionHeading}>Why Your Review Matters</Heading>
            <Section style={benefitItem}>
              <Text style={benefitIcon}>✓</Text>
              <Text style={benefitText}>
                Help other guests choose the perfect vehicle
              </Text>
            </Section>
            <Section style={benefitItem}>
              <Text style={benefitIcon}>✓</Text>
              <Text style={benefitText}>Share your luxury experience</Text>
            </Section>
            <Section style={benefitItem}>
              <Text style={benefitIcon}>✓</Text>
              <Text style={benefitText}>
                Help us maintain our high standards
              </Text>
            </Section>
          </Section>

          {/* Loyalty Points Reminder */}
          <Section style={loyaltySection}>
            <Text style={loyaltyIcon}>🎁</Text>
            <Text style={loyaltyText}>
              <strong>Don't forget!</strong> You've earned loyalty points from
              this booking. Check your dashboard to see your rewards balance.
            </Text>
          </Section>

          {/* Footer */}
          <Section style={footer}>
            <Text style={footerText}>
              We look forward to serving you again soon. For any questions or
              concerns, contact us at support@hilton-rides.com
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

export default ReviewRequestEmail;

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

const thankYouSection = {
  textAlign: "center" as const,
  padding: "40px 20px",
};

const thankYouIcon = {
  fontSize: "48px",
  margin: "0",
};

const thankYouHeading = {
  fontSize: "24px",
  fontWeight: "600",
  color: "#000000",
  margin: "16px 0 8px 0",
};

const thankYouText = {
  fontSize: "16px",
  color: "#666666",
  lineHeight: "24px",
  margin: "0",
};

const referenceSection = {
  textAlign: "center" as const,
  padding: "20px",
  backgroundColor: "#FAFAFA",
  borderRadius: "8px",
  margin: "20px 0",
};

const referenceLabel = {
  fontSize: "12px",
  color: "#999999",
  textTransform: "uppercase" as const,
  letterSpacing: "1px",
  margin: "0",
};

const referenceValue = {
  fontSize: "18px",
  fontWeight: "700",
  color: "#D4AF37",
  margin: "8px 0 0 0",
};

const reviewSection = {
  padding: "30px 20px",
  textAlign: "center" as const,
};

const sectionHeading = {
  fontSize: "18px",
  fontWeight: "600",
  color: "#000000",
  margin: "0 0 16px 0",
};

const reviewText = {
  fontSize: "14px",
  color: "#666666",
  lineHeight: "22px",
  margin: "0 0 24px 0",
};

const starsSection = {
  padding: "20px 0",
};

const starsText = {
  fontSize: "32px",
  margin: "0",
};

const starsLabel = {
  fontSize: "13px",
  color: "#999999",
  margin: "8px 0 0 0",
};

const buttonSection = {
  textAlign: "center" as const,
  padding: "20px 0",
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

const benefitsSection = {
  padding: "30px 20px",
  backgroundColor: "#F9F9F9",
  borderRadius: "8px",
  margin: "20px 0",
};

const benefitItem = {
  display: "flex" as const,
  alignItems: "center" as const,
  padding: "8px 0",
};

const benefitIcon = {
  fontSize: "18px",
  color: "#D4AF37",
  marginRight: "12px",
  fontWeight: "700",
};

const benefitText = {
  fontSize: "14px",
  color: "#666666",
  margin: "0",
};

const loyaltySection = {
  padding: "20px",
  textAlign: "center" as const,
  backgroundColor: "#FFF9E6",
  borderRadius: "8px",
  margin: "20px 0",
  border: "1px solid #D4AF37",
};

const loyaltyIcon = {
  fontSize: "32px",
  margin: "0 0 8px 0",
};

const loyaltyText = {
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
