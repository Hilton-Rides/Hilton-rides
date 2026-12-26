/**
 * Contact Us Page
 * Displays support information and contact form
 * Requirements: 58.1-58.7
 *
 * Server Component. `?vehicle={slug}` (sent by the Enquire links of sample
 * vehicles, premium-redesign Requirements 9.4, 14.6) is looked up on the
 * server; when it names a non-inactive vehicle, the enquiry subject and
 * message are prefilled with that vehicle's brand, model and year. Unknown
 * or malformed values are ignored and never echoed into the page.
 */

import { Mail, Phone, MapPin, Clock } from "lucide-react";
import { buildEnquiryPrefill } from "@/lib/contact/enquiry";
import { getEnquiryVehicle } from "@/lib/contact/server/enquiry-vehicle";
import { ContactForm } from "./contact-form";

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const vehicle = await getEnquiryVehicle(params.vehicle);
  const prefill = vehicle ? buildEnquiryPrefill(vehicle) : null;

  return (
    <div className="container mx-auto px-4 py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="font-display text-4xl font-bold text-text-primary mb-4">Contact Us</h1>
        <p className="text-lg text-text-muted max-w-2xl mx-auto">
          Have questions or need assistance? We&apos;re here to help. Reach out to
          our team and we&apos;ll get back to you as soon as possible.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Contact Information */}
        <div>
          <h2 className="text-2xl font-bold text-text-primary mb-6">
            Get in Touch
          </h2>

          <div className="space-y-6">
            {/* Address */}
            <div className="flex items-start gap-4 p-4 bg-surface-raised rounded-lg border border-border"
            >
              <div className="p-3 bg-accent-gold/10 rounded-lg">
                <MapPin className="w-6 h-6 text-accent-gold" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-semibold text-text-primary mb-1">Location</h3>
                <p className="text-text-muted">
                  Transcorp Hilton Hotel Abuja
                  <br />
                  1 Aguiyi Ironsi Street
                  <br />
                  Maitama, Abuja, Nigeria
                </p>
              </div>
            </div>

            {/* Phone */}
            <div className="flex items-start gap-4 p-4 bg-surface-raised rounded-lg border border-border"
            >
              <div className="p-3 bg-accent-gold/10 rounded-lg">
                <Phone className="w-6 h-6 text-accent-gold" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-semibold text-text-primary mb-1">Phone</h3>
                <p className="text-text-muted">
                  +234 (0) 9 461 5000
                  <br />
                  Available 24/7
                </p>
              </div>
            </div>

            {/* Email */}
            <div className="flex items-start gap-4 p-4 bg-surface-raised rounded-lg border border-border"
            >
              <div className="p-3 bg-accent-gold/10 rounded-lg">
                <Mail className="w-6 h-6 text-accent-gold" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-semibold text-text-primary mb-1">Email</h3>
                <p className="text-text-muted">
                  support@hilton-rides.com
                  <br />
                  We respond within 24 hours
                </p>
              </div>
            </div>

            {/* Hours */}
            <div className="flex items-start gap-4 p-4 bg-surface-raised rounded-lg border border-border"
            >
              <div className="p-3 bg-accent-gold/10 rounded-lg">
                <Clock className="w-6 h-6 text-accent-gold" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-semibold text-text-primary mb-1">
                  Business Hours
                </h3>
                <p className="text-text-muted">
                  Monday - Sunday: 24/7
                  <br />
                  Concierge service available anytime
                </p>
              </div>
            </div>
          </div>

          {/* WhatsApp CTA */}
          <div className="mt-8 p-6 bg-accent-blue/10 rounded-lg border border-accent-blue/30">
            <h3 className="font-semibold text-text-primary mb-2">
              Need Immediate Assistance?
            </h3>
            <p className="text-text-muted mb-4">
              Chat with our concierge team on WhatsApp for instant support.
            </p>
            <a
              href="https://wa.me/2349461500"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-accent-gold text-accent-gold-foreground font-semibold rounded-md hover:bg-accent-gold/90 transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
              </svg>
              Chat on WhatsApp
            </a>
          </div>
        </div>

        {/* Contact Form */}
        <div>
          <h2 className="text-2xl font-bold text-text-primary mb-6">
            Send us a Message
          </h2>

          <ContactForm prefill={prefill} />
        </div>
      </div>
    </div>
  );
}
