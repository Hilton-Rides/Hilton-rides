"use client";

import { Card } from "@/components/ui/card";
import { Scale } from "lucide-react";
import { useState, useEffect } from "react";

export default function TermsPage() {
  const [lastUpdated, setLastUpdated] = useState("December 2024");

  useEffect(() => {
    // Use ISO date format for consistency
    setLastUpdated(new Date().toISOString().split("T")[0]);
  }, []);

  return (
    <div className="min-h-screen bg-surface py-20 px-4 text-text-primary">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <Scale className="w-16 h-16 text-accent-gold mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-4xl md:text-5xl font-bold text-text-primary mb-4">
            Terms of Service
          </h1>
          <p className="text-text-muted">
            Last updated: {lastUpdated}
          </p>
        </div>

        <Card className="p-8 border-border bg-surface-raised shadow-sm">
          <div className="max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                1. Acceptance of Terms
              </h2>
              <p className="text-text-muted mb-4">
                By accessing and using Hilton-Rides luxury car rental services,
                you accept and agree to be bound by these Terms of Service. This
                service is exclusively available to guests of Transcorp Hilton
                Hotel Abuja and authorized business service users.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                2. Eligibility Requirements
              </h2>
              <p className="text-text-muted mb-4">
                To rent a vehicle from Hilton-Rides, you must:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Be at least 25 years of age</li>
                <li>Hold a valid driver's license for at least 2 years</li>
                <li>
                  Be a registered guest at Transcorp Hilton Hotel Abuja or an
                  authorized business service user
                </li>
                <li>Provide valid identification and payment information</li>
                <li>Have a clean driving record with no major violations</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                3. Booking and Reservations
              </h2>
              <p className="text-text-muted mb-4">
                All bookings are subject to vehicle availability. A booking is
                confirmed only after:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Successful payment processing</li>
                <li>Receipt of booking confirmation via email and SMS</li>
                <li>Verification of eligibility requirements</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                4. Payment Terms
              </h2>
              <p className="text-text-muted mb-4">
                Payment is required in full at the time of booking. We accept:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Paystack (Nigerian cards and bank transfers)</li>
                <li>Flutterwave (multiple African payment methods)</li>
              </ul>
              <p className="text-text-muted mt-4">
                All prices are in Nigerian Naira (₦) and include applicable
                taxes unless otherwise stated.
              </p>
            </section>

            <section id="cancellation" className="mb-8 scroll-mt-24">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                5. Cancellation Policy
              </h2>
              <p className="text-text-muted mb-4">
                Cancellations are subject to the following refund schedule:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>More than 48 hours before pickup: 100% refund</li>
                <li>24-48 hours before pickup: 50% refund</li>
                <li>Less than 24 hours before pickup: No refund</li>
              </ul>
              <p className="text-text-muted mt-4">
                Refunds are processed within 5-7 business days to the original
                payment method.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                6. Vehicle Use and Restrictions
              </h2>
              <p className="text-text-muted mb-4">
                You agree to:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Use the vehicle only for lawful purposes</li>
                <li>Not sublease or lend the vehicle to others</li>
                <li>
                  Not use the vehicle for racing, towing, or off-road driving
                </li>
                <li>Not transport illegal substances or contraband</li>
                <li>
                  Maintain the vehicle in good condition during the rental
                  period
                </li>
                <li>Return the vehicle on time with the same fuel level</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                7. Insurance and Liability
              </h2>
              <p className="text-text-muted mb-4">
                All vehicles include basic insurance coverage. Optional
                comprehensive insurance is available at booking. You are
                responsible for:
              </p>
              <ul className="list-disc pl-6 text-text-muted space-y-2">
                <li>Any damage to the vehicle during your rental period</li>
                <li>Traffic violations and fines incurred</li>
                <li>Loss or theft of the vehicle due to negligence</li>
                <li>Deductibles as specified in your insurance coverage</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                8. Loyalty Program
              </h2>
              <p className="text-text-muted mb-4">
                Earn 2% of your booking amount as loyalty points. Points can be
                redeemed for discounts on future bookings. Points expire after
                12 months of account inactivity.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                9. Limitation of Liability
              </h2>
              <p className="text-text-muted mb-4">
                Hilton-Rides shall not be liable for any indirect, incidental,
                special, or consequential damages arising from your use of our
                services. Our total liability shall not exceed the amount paid
                for your rental.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                10. Modifications to Terms
              </h2>
              <p className="text-text-muted mb-4">
                We reserve the right to modify these terms at any time. Changes
                will be effective immediately upon posting. Continued use of our
                services constitutes acceptance of modified terms.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-bold text-text-primary mb-4">
                11. Contact Information
              </h2>
              <p className="text-text-muted mb-4">
                For questions about these Terms of Service, contact us at:
              </p>
              <p className="text-text-muted">
                Email: legal@hilton-rides.com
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
