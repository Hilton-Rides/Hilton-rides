/**
 * Site footer (Req 4.5, 21.1, 23.3).
 *
 * A fixed-dark section: it always renders on `surface-inverse` with the
 * `*-on-inverse` text and accent tokens, in both themes. It is a Server
 * Component, so the copyright year is computed once on the server (in the
 * Business_Locale time zone) and never recomputed during a client render.
 */

import Link from "next/link";
import {
  Facebook,
  Twitter,
  Instagram,
  Linkedin,
  Mail,
  Phone,
  MapPin,
  ArrowRight,
  Send,
  Clock,
  Shield,
  Award,
  CreditCard,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { TZ } from "@/lib/format/locale";

/** Current year in Africa/Lagos, computed on the server. */
function currentBusinessYear(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-NG", { year: "numeric", timeZone: TZ }).format(now);
}

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue-on-inverse";

const linkClass = `text-text-on-inverse-muted hover:text-accent-gold-on-inverse transition-colors duration-(--dur-fast) ${focusRing}`;

const goldButton = `inline-flex items-center justify-center rounded-lg bg-accent-gold-on-inverse font-semibold text-surface-inverse transition-colors duration-(--dur-fast) hover:bg-accent-gold-on-inverse/90 ${focusRing}`;

const headingClass = "font-display font-bold text-accent-gold-on-inverse";

const features = [
  { icon: Shield, text: "Secure Booking" },
  { icon: Clock, text: "24/7 Support" },
  { icon: Award, text: "Premium Fleet" },
  { icon: CreditCard, text: "Easy Payment" },
];

const quickLinks = [
  { href: "/vehicles", label: "Browse Fleet" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/why-choose-us", label: "Why Choose Us" },
  { href: "/dashboard", label: "My Dashboard" },
  { href: "/contact", label: "Contact" },
  { href: "/faq", label: "FAQ" },
];

const legalLinks = [
  { href: "/legal/terms", label: "Terms of Service" },
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/cookies", label: "Cookie Policy" },
  // Cancellation terms are section 5 of the Terms of Service page.
  { href: "/legal/terms#cancellation", label: "Cancellation Policy" },
];

const socialLinks = [
  { href: "https://facebook.com", icon: Facebook, label: "Facebook" },
  { href: "https://twitter.com", icon: Twitter, label: "Twitter" },
  { href: "https://instagram.com", icon: Instagram, label: "Instagram" },
  { href: "https://linkedin.com", icon: Linkedin, label: "LinkedIn" },
];

export function Footer() {
  const currentYear = currentBusinessYear();

  return (
    <footer
      className="border-t border-accent-gold-on-inverse/20 bg-surface-inverse text-text-on-inverse"
      role="contentinfo"
    >
      {/* Top Section with Newsletter */}
      <div className="border-b border-accent-gold-on-inverse/20 bg-accent-gold-on-inverse/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 items-center">
            <div>
              <h2 className={`text-sm md:text-xl mb-1 md:mb-2 ${headingClass}`}>
                Stay Connected
              </h2>
              <p className="text-xs md:text-sm text-text-on-inverse-muted">
                Get exclusive offers and updates delivered to your inbox
              </p>
            </div>
            <form className="flex flex-col gap-1">
              <label
                htmlFor="footer-newsletter-email"
                className="text-xs font-medium text-text-on-inverse-muted"
              >
                Email address
              </label>
              <div className="flex gap-2">
                <Input
                  id="footer-newsletter-email"
                  type="email"
                  placeholder="Enter your email"
                  className="h-11 border-text-on-inverse/25 bg-text-on-inverse/10 text-text-on-inverse placeholder:text-text-on-inverse-muted focus-visible:border-accent-blue-on-inverse focus-visible:ring-accent-blue-on-inverse"
                />
                <button
                  type="submit"
                  className={`${goldButton} shrink-0 min-w-[44px] min-h-[44px] px-3`}
                  aria-label="Subscribe to newsletter"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8 mb-6 md:mb-8">
          {/* Company Info */}
          <div>
            <h2 className={`text-sm md:text-xl mb-2 md:mb-3 ${headingClass}`}>
              Hilton-Rides
            </h2>
            <p className="text-text-on-inverse-muted mb-3 md:mb-4 text-xs md:text-sm leading-relaxed">
              Premium luxury car rental exclusively for Transcorp Hilton Hotel
              Abuja guests.
            </p>
            <Link
              href="/vehicles"
              className={`${goldButton} gap-1 px-4 text-xs w-full sm:w-auto min-h-[44px]`}
            >
              Book Now <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>

          {/* Quick Links */}
          <nav aria-label="Quick links">
            <h2 className={`text-sm mb-2 md:mb-3 ${headingClass}`}>Quick Links</h2>
            <ul className="space-y-1 md:space-y-1.5">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`${linkClass} text-xs md:text-sm py-1.5 lg:py-0.5 min-h-[44px] lg:min-h-0 flex items-center`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Legal */}
          <nav aria-label="Legal information">
            <h2 className={`text-sm mb-2 md:mb-3 ${headingClass}`}>Legal</h2>
            <ul className="space-y-1 md:space-y-1.5">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`${linkClass} text-xs md:text-sm py-1.5 lg:py-0.5 min-h-[44px] lg:min-h-0 flex items-center`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact Info */}
          <div>
            <h2 className={`text-sm mb-2 md:mb-3 ${headingClass}`}>Contact Us</h2>
            <address className="not-italic space-y-2 mb-3 md:mb-4">
              <div className="flex items-start gap-2">
                <MapPin
                  className="w-4 h-4 text-accent-gold-on-inverse shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="text-text-on-inverse-muted text-xs md:text-sm">
                  Transcorp Hilton Hotel, Maitama, Abuja
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone
                  className="w-4 h-4 text-accent-gold-on-inverse shrink-0"
                  aria-hidden="true"
                />
                <a
                  href="tel:+2348012345678"
                  className={`${linkClass} text-xs md:text-sm min-h-[44px] lg:min-h-0 inline-flex items-center`}
                >
                  +234 801 234 5678
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail
                  className="w-4 h-4 text-accent-gold-on-inverse shrink-0"
                  aria-hidden="true"
                />
                <a
                  href="mailto:info@hilton-rides.com"
                  className={`${linkClass} text-xs md:text-sm min-h-[44px] lg:min-h-0 inline-flex items-center`}
                >
                  info@hilton-rides.com
                </a>
              </div>
            </address>

            {/* Social Media */}
            <nav aria-label="Social media links">
              <ul className="flex gap-2">
                {socialLinks.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${linkClass} p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-accent-gold-on-inverse/10`}
                      aria-label={`Visit our ${social.label} page`}
                    >
                      <social.icon className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        {/* Features Bar */}
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4 py-4 md:py-6 border-y border-accent-gold-on-inverse/20">
          {features.map((feature) => (
            <li
              key={feature.text}
              className="flex items-center gap-2 justify-center sm:justify-start"
            >
              <feature.icon
                className="w-4 md:w-5 h-4 md:h-5 text-accent-gold-on-inverse"
                aria-hidden="true"
              />
              <span className="text-xs text-text-on-inverse-muted">{feature.text}</span>
            </li>
          ))}
        </ul>

        {/* Bottom Bar */}
        <div className="pt-4 md:pt-6">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-2 text-center sm:text-left">
            <p className="text-text-on-inverse-muted text-xs">
              © {currentYear} Hilton-Rides. All rights reserved.
            </p>
            <p className="text-text-on-inverse-muted text-xs">
              Exclusively for Transcorp Hilton Hotel Abuja guests
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
