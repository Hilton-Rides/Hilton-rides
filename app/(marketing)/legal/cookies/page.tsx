"use client";

import { Card } from "@/components/ui/card";
import { Cookie } from "lucide-react";
import { useState, useEffect } from "react";

export default function CookiesPage() {
  const [lastUpdated, setLastUpdated] = useState("December 2024");

  useEffect(() => {
    // Use ISO date format for consistency
    setLastUpdated(new Date().toISOString().split("T")[0]);
  }, []);

  return (
    <div className="min-h-screen bg-surface py-20 px-4 text-text-primary">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <Cookie className="w-16 h-16 text-accent-gold mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-4xl md:text-5xl font-bold text-text-primary mb-4">
            Cookie Policy
          </h1>
          <p className="text-text-muted">
            Last updated: {lastUpdated}
          </p>
        </div>

        <Card className="p-8 border-border bg-surface-raised shadow-sm">
          <div className="max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                1. What Are Cookies?
              </h2>
              <p className="text-text-muted mb-4">
                Cookies are small text files that are placed on your device when
                you visit our website. They help us provide you with a better
                experience by remembering your preferences and understanding how
                you use our services.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                2. Types of Cookies We Use
              </h2>

              <h3 className="text-xl font-semibold text-text-primary mb-3">
                Essential Cookies
              </h3>
              <p className="text-text-muted mb-4">
                These cookies are necessary for the website to function
                properly. They enable core functionality such as:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2 mb-6">
                <li>User authentication and session management</li>
                <li>Security and fraud prevention</li>
                <li>Booking process and shopping cart functionality</li>
                <li>Load balancing and performance optimization</li>
              </ul>
              <p className="text-text-muted mb-4">
                <strong>Duration:</strong> Session cookies (deleted when you
                close your browser) or up to 30 days
              </p>

              <h3 className="text-xl font-semibold text-text-primary mb-3 mt-6">
                Functional Cookies
              </h3>
              <p className="text-text-muted mb-4">
                These cookies allow us to remember your preferences and provide
                enhanced features:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2 mb-6">
                <li>Language and region preferences</li>
                <li>Theme selection (light/dark mode)</li>
                <li>Filter and search preferences</li>
                <li>Booking wizard progress</li>
              </ul>
              <p className="text-text-muted mb-4">
                <strong>Duration:</strong> Up to 12 months
              </p>

              <h3 className="text-xl font-semibold text-text-primary mb-3 mt-6">
                Analytics Cookies
              </h3>
              <p className="text-text-muted mb-4">
                These cookies help us understand how visitors interact with our
                website:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2 mb-6">
                <li>Pages visited and time spent on each page</li>
                <li>Click patterns and navigation paths</li>
                <li>Device and browser information</li>
                <li>Error messages and performance metrics</li>
              </ul>
              <p className="text-text-muted mb-4">
                <strong>Duration:</strong> Up to 24 months
              </p>

              <h3 className="text-xl font-semibold text-text-primary mb-3 mt-6">
                Marketing Cookies
              </h3>
              <p className="text-text-muted mb-4">
                With your consent, these cookies are used to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2 mb-6">
                <li>Show relevant advertisements</li>
                <li>Track campaign effectiveness</li>
                <li>Personalize content and offers</li>
                <li>Retarget visitors across platforms</li>
              </ul>
              <p className="text-text-muted mb-4">
                <strong>Duration:</strong> Up to 12 months
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                3. Third-Party Cookies
              </h2>
              <p className="text-text-muted mb-4">
                We use services from trusted third parties that may set cookies
                on your device:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>
                  <strong>Payment Processors:</strong> Paystack and Flutterwave for secure payment processing
                </li>
                <li>
                  <strong>Google Maps:</strong> For location services and
                  vehicle tracking
                </li>
                <li>
                  <strong>Analytics:</strong> To understand user behavior and
                  improve our services
                </li>
                <li>
                  <strong>Social Media:</strong> For social sharing features
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                4. Cookie Management
              </h2>
              <p className="text-text-muted mb-4">
                You can control and manage cookies in several ways:
              </p>

              <h3 className="text-xl font-semibold text-text-primary mb-3">
                Browser Settings
              </h3>
              <p className="text-text-muted mb-4">
                Most browsers allow you to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2 mb-6">
                <li>View and delete cookies</li>
                <li>Block third-party cookies</li>
                <li>Block all cookies (may affect functionality)</li>
                <li>Clear cookies when closing the browser</li>
              </ul>

              <h3 className="text-xl font-semibold text-text-primary mb-3 mt-6">
                Our Cookie Consent Tool
              </h3>
              <p className="text-text-muted mb-4">
                When you first visit our website, you'll see a cookie consent
                banner. You can:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Accept all cookies</li>
                <li>Reject non-essential cookies</li>
                <li>Customize your cookie preferences</li>
                <li>
                  Change your preferences at any time through your account
                  settings
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                5. Browser-Specific Instructions
              </h2>
              <p className="text-text-muted mb-4">
                To manage cookies in your browser:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>
                  <strong>Chrome:</strong> Settings → Privacy and security →
                  Cookies and other site data
                </li>
                <li>
                  <strong>Firefox:</strong> Options → Privacy & Security →
                  Cookies and Site Data
                </li>
                <li>
                  <strong>Safari:</strong> Preferences → Privacy → Manage
                  Website Data
                </li>
                <li>
                  <strong>Edge:</strong> Settings → Cookies and site permissions
                  → Cookies and site data
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                6. Impact of Disabling Cookies
              </h2>
              <p className="text-text-muted mb-4">
                If you disable cookies, some features may not work properly:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>You may need to log in repeatedly</li>
                <li>Your preferences won't be saved</li>
                <li>The booking process may not function correctly</li>
                <li>Some pages may load slowly or not display properly</li>
                <li>Personalized features will be unavailable</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                7. Local Storage and Similar Technologies
              </h2>
              <p className="text-text-muted mb-4">
                In addition to cookies, we use similar technologies:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>
                  <strong>Local Storage:</strong> To store booking wizard
                  progress and user preferences
                </li>
                <li>
                  <strong>Session Storage:</strong> For temporary data during
                  your browsing session
                </li>
                <li>
                  <strong>IndexedDB:</strong> For offline functionality and
                  caching
                </li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                8. Updates to This Policy
              </h2>
              <p className="text-text-muted mb-4">
                We may update this Cookie Policy to reflect changes in
                technology or legal requirements. We will notify you of
                significant changes through our website or via email.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                9. Contact Us
              </h2>
              <p className="text-text-muted mb-4">
                If you have questions about our use of cookies, contact us at:
              </p>
              <p className="text-text-muted">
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
