"use client";

import { Card } from "@/components/ui/card";
import { Shield } from "lucide-react";
import { useState, useEffect } from "react";

export default function PrivacyPage() {
  const [lastUpdated, setLastUpdated] = useState("December 2024");

  useEffect(() => {
    // Use ISO date format for consistency
    setLastUpdated(new Date().toISOString().split("T")[0]);
  }, []);

  return (
    <div className="min-h-screen bg-surface py-20 px-4 text-text-primary">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <Shield className="w-16 h-16 text-accent-gold mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-4xl md:text-5xl font-bold text-text-primary mb-4">
            Privacy Policy
          </h1>
          <p className="text-text-muted">
            Last updated: {lastUpdated}
          </p>
        </div>

        <Card className="p-8 border-border bg-surface-raised shadow-sm">
          <div className="max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                1. Introduction
              </h2>
              <p className="text-text-muted mb-4">
                Hilton-Rides ("we," "our," or "us") is committed to protecting
                your privacy. This Privacy Policy explains how we collect, use,
                disclose, and safeguard your information when you use our luxury
                car rental services.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                2. Information We Collect
              </h2>
              <h3 className="text-xl font-semibold text-text-primary mb-3">
                Personal Information
              </h3>
              <p className="text-text-muted mb-4">
                We collect information that you provide directly to us,
                including:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Full name and contact information (email, phone number)</li>
                <li>Hotel room number and guest verification details</li>
                <li>Driver's license information</li>
                <li>
                  Payment information (processed securely through third-party
                  providers)
                </li>
                <li>Booking preferences and special requests</li>
                <li>Communication preferences</li>
              </ul>

              <h3 className="text-xl font-semibold text-text-primary mb-3 mt-6">
                Automatically Collected Information
              </h3>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>
                  Device information (IP address, browser type, operating
                  system)
                </li>
                <li>Usage data (pages visited, time spent, features used)</li>
                <li>
                  GPS location data (with your consent, for vehicle tracking)
                </li>
                <li>Cookies and similar tracking technologies</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                3. How We Use Your Information
              </h2>
              <p className="text-text-muted mb-4">
                We use your information to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Process and manage your vehicle reservations</li>
                <li>Verify your identity and eligibility</li>
                <li>Process payments and prevent fraud</li>
                <li>Send booking confirmations, reminders, and updates</li>
                <li>Provide customer support and respond to inquiries</li>
                <li>Manage our loyalty rewards program</li>
                <li>
                  Track vehicle location during active rentals (with consent)
                </li>
                <li>Improve our services and user experience</li>
                <li>Send marketing communications (with your consent)</li>
                <li>Comply with legal obligations</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                4. Information Sharing and Disclosure
              </h2>
              <p className="text-text-muted mb-4">
                We may share your information with:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>
                  <strong>Transcorp Hilton Hotel Abuja:</strong> To verify guest
                  status
                </li>
                <li>
                  <strong>Payment Processors:</strong> Paystack and Flutterwave for secure payment processing
                </li>
                <li>
                  <strong>Service Providers:</strong> Email and SMS providers
                  for communications
                </li>
                <li>
                  <strong>Chauffeurs:</strong> When you request chauffeur
                  services
                </li>
                <li>
                  <strong>Legal Authorities:</strong> When required by law or to
                  protect our rights
                </li>
                <li>
                  <strong>Business Partners:</strong> With your consent, for
                  partner offers
                </li>
              </ul>
              <p className="text-text-muted mt-4">
                We do not sell your personal information to third parties.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                5. Data Security
              </h2>
              <p className="text-text-muted mb-4">
                We implement industry-standard security measures to protect your
                information:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>SSL/TLS encryption for data transmission</li>
                <li>Secure database storage with encryption at rest</li>
                <li>Regular security audits and vulnerability assessments</li>
                <li>Access controls and authentication requirements</li>
                <li>Employee training on data protection</li>
              </ul>
              <p className="text-text-muted mt-4">
                However, no method of transmission over the internet is 100%
                secure. We cannot guarantee absolute security.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                6. Your Privacy Rights
              </h2>
              <p className="text-text-muted mb-4">
                You have the right to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>
                  <strong>Access:</strong> Request a copy of your personal
                  information
                </li>
                <li>
                  <strong>Correction:</strong> Update or correct inaccurate
                  information
                </li>
                <li>
                  <strong>Deletion:</strong> Request deletion of your personal
                  information
                </li>
                <li>
                  <strong>Opt-Out:</strong> Unsubscribe from marketing
                  communications
                </li>
                <li>
                  <strong>Data Portability:</strong> Receive your data in a
                  portable format
                </li>
                <li>
                  <strong>Withdraw Consent:</strong> Withdraw consent for data
                  processing
                </li>
              </ul>
              <p className="text-text-muted mt-4">
                To exercise these rights, contact us at privacy@hilton-rides.com
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                7. Cookies and Tracking Technologies
              </h2>
              <p className="text-text-muted mb-4">
                We use cookies and similar technologies to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Remember your preferences and settings</li>
                <li>Maintain your session and authentication</li>
                <li>Analyze site usage and performance</li>
                <li>Provide personalized content and recommendations</li>
              </ul>
              <p className="text-text-muted mt-4">
                You can control cookies through your browser settings. See our
                Cookie Policy for more details.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                8. Data Retention
              </h2>
              <p className="text-text-muted mb-4">
                We retain your personal information for as long as necessary to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Provide our services and maintain your account</li>
                <li>
                  Comply with legal obligations (e.g., tax records for 7 years)
                </li>
                <li>Resolve disputes and enforce our agreements</li>
                <li>Maintain business records and analytics</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                9. Children's Privacy
              </h2>
              <p className="text-text-muted mb-4">
                Our services are not intended for individuals under 18 years of
                age. We do not knowingly collect personal information from
                children.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                10. International Data Transfers
              </h2>
              <p className="text-text-muted mb-4">
                Your information may be transferred to and processed in
                countries other than Nigeria. We ensure appropriate safeguards
                are in place to protect your information in accordance with this
                Privacy Policy.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                11. Changes to This Privacy Policy
              </h2>
              <p className="text-text-muted mb-4">
                We may update this Privacy Policy from time to time. We will
                notify you of significant changes via email or through our
                platform. Your continued use of our services after changes
                constitutes acceptance.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                12. Contact Us
              </h2>
              <p className="text-text-muted mb-4">
                For questions about this Privacy Policy or our data practices,
                contact:
              </p>
              <p className="text-text-muted">
                <strong>Data Protection Officer</strong>
                <br />
                Email: privacy@hilton-rides.com
                <br />
                Phone: +234 801 234 5678
                <br />
                Address: Transcorp Hilton Hotel Abuja, 1 Aguiyi Ironsi Street,
                Maitama, Abuja, Nigeria
              </p>
            </section>
          </div>
        </Card>
      </div>
    </div>
  );
}
