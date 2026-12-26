/**
 * FAQ Page
 * Displays frequently asked questions
 * Requirements: 58.5
 */

"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import Link from "next/link";

interface FAQItem {
  question: string;
  answer: string;
}

const faqs: FAQItem[] = [
  {
    question: "How do I book a vehicle?",
    answer:
      "Browse our vehicle collection, select your preferred car, choose your dates, and complete the booking process. You can pay securely using Paystack or Flutterwave.",
  },
  {
    question: "What documents do I need to rent a vehicle?",
    answer:
      "You'll need a valid driver's license, a government-issued ID, and a credit/debit card for payment. International guests may need an International Driving Permit.",
  },
  {
    question: "Can I request a chauffeur?",
    answer:
      "Yes! During the booking process, you can request a professional chauffeur service. Our experienced drivers are available 24/7 to provide you with a premium driven experience.",
  },
  {
    question: "What is your cancellation policy?",
    answer:
      "Cancellations made 48 hours or more before pickup receive a full refund. Cancellations within 48 hours are subject to a 50% cancellation fee. No-shows are non-refundable.",
  },
  {
    question: "How does the loyalty program work?",
    answer:
      "Earn 2% of your booking amount as loyalty points with every rental. Points can be automatically applied as discounts on future bookings. Progress through Bronze, Silver, Gold, and Platinum tiers for additional benefits.",
  },
  {
    question: "Can I track my vehicle in real-time?",
    answer:
      "Yes! Once your booking is active, you can track your vehicle's location in real-time through your dashboard using our GPS tracking feature.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We accept all major credit and debit cards through Paystack and Flutterwave. All payments are processed securely with industry-standard encryption.",
  },
  {
    question: "Is insurance included in the rental price?",
    answer:
      "Basic insurance is included in all rentals. You can upgrade to comprehensive insurance coverage during the booking process for additional protection.",
  },
  {
    question: "Can I extend my rental period?",
    answer:
      "Yes, you can request an extension through your dashboard or by contacting our support team. Extensions are subject to vehicle availability and will be charged at the standard daily rate.",
  },
  {
    question: "What happens if the vehicle breaks down?",
    answer:
      "In the unlikely event of a breakdown, contact our 24/7 support immediately. We'll arrange roadside assistance or provide a replacement vehicle at no additional cost.",
  },
  {
    question: "Do you offer airport pickup and drop-off?",
    answer:
      "Yes! We offer complimentary pickup and drop-off at Nnamdi Azikiwe International Airport for all bookings. Just provide your flight details during booking.",
  },
  {
    question: "Can I add additional drivers?",
    answer:
      "Additional drivers can be added during the booking process. All drivers must meet our age and license requirements and be present during vehicle pickup.",
  },
  {
    question: "What extras are available?",
    answer:
      "We offer child seats, GPS navigation, Wi-Fi hotspots, phone chargers, and comprehensive insurance upgrades. All extras can be added during the booking process.",
  },
  {
    question: "How do I leave a review?",
    answer:
      "After your rental is complete, you'll receive an email invitation to leave a review. You can also submit reviews directly from your dashboard.",
  },
  {
    question: "What if I need to change my booking?",
    answer:
      "Contact our support team to modify your booking. Changes are subject to availability and may incur additional charges depending on the modification.",
  },
];

function FAQAccordion({ faq }: { faq: FAQItem }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full min-h-11 px-6 py-4 flex items-center justify-between gap-4 bg-surface-raised hover:bg-surface-muted transition-colors text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="font-semibold text-text-primary">{faq.question}</span>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronDown className="w-5 h-5 text-text-muted" aria-hidden="true" />
        </motion.div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-6 py-4 bg-surface-muted text-text-primary">
              {faq.answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FAQPage() {
  return (
    <div className="container mx-auto px-4 py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="font-display text-4xl font-bold text-text-primary mb-4">
          Frequently Asked Questions
        </h1>
        <p className="text-lg text-text-muted max-w-2xl mx-auto">
          Find answers to common questions about our luxury car rental service.
          Can't find what you're looking for? Contact our support team.
        </p>
      </div>

      {/* FAQ List */}
      <div className="max-w-3xl mx-auto space-y-4 mb-12">
        {faqs.map((faq, index) => (
          <FAQAccordion key={index} faq={faq} />
        ))}
      </div>

      {/* Contact CTA */}
      <div className="max-w-3xl mx-auto text-center p-8 bg-linear-to-r from-accent-gold/10 to-accent-gold/5 rounded-lg border border-accent-gold/20">
        <h2 className="text-2xl font-bold text-text-primary mb-4">
          Still Have Questions?
        </h2>
        <p className="text-text-muted mb-6">
          Our support team is available 24/7 to assist you with any inquiries.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center justify-center px-6 py-3 bg-accent-gold text-accent-gold-foreground font-semibold rounded-md hover:bg-accent-gold/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Contact Support
          </Link>
          <a
            href="https://wa.me/2349461500"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center px-6 py-3 border-2 border-accent-gold text-accent-gold font-semibold rounded-md hover:bg-surface-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Chat on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
