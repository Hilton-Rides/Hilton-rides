/**
 * How It Works Page
 * Detailed explanation of the booking process
 */

import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import {
  ArrowRight,
  Calendar,
  Car,
  CheckCircle,
  CreditCard,
  Key,
} from "lucide-react";

export default function HowItWorksPage() {
  const steps = [
    {
      number: "01",
      icon: Car,
      title: "Browse Fleet",
      description:
        "Explore our luxury vehicle collection with real-time availability. Filter by brand, type, price range, and passenger capacity to find your perfect match.",
      details: [
        "View detailed specifications and high-quality images",
        "Check real-time availability calendar",
        "Compare multiple vehicles side-by-side",
        "Read customer reviews and ratings",
      ],
    },
    {
      number: "02",
      icon: Calendar,
      title: "Select Dates",
      description:
        "Choose your rental period and add optional chauffeur service. Our calendar shows real-time availability to prevent double bookings.",
      details: [
        "Pick-up and return date selection",
        "Add professional chauffeur service",
        "View dynamic pricing based on season",
        "Minimum rental period applies",
      ],
    },
    {
      number: "03",
      icon: CheckCircle,
      title: "Customize",
      description:
        "Add extras like insurance, child seats, or premium amenities to personalize your rental experience.",
      details: [
        "Premium insurance coverage options",
        "Child safety seats (various sizes)",
        "GPS navigation system",
        "Wi-Fi hotspot and phone charger",
      ],
    },
    {
      number: "04",
      icon: CreditCard,
      title: "Secure Payment",
      description:
        "Complete booking with your preferred payment method securely. We support multiple payment providers for your convenience.",
      details: [
        "Paystack (Primary - Nigerian cards)",
        "Flutterwave (Alternative option)",
        "Earn 2% loyalty points on every booking",
      ],
    },
    {
      number: "05",
      icon: Key,
      title: "Enjoy Your Ride",
      description:
        "Receive confirmation and track your vehicle in real-time. Our concierge team is available 24/7 for support.",
      details: [
        "Instant booking confirmation via email & SMS",
        "Real-time GPS tracking during rental",
        "24/7 WhatsApp concierge support",
        "Easy cancellation within policy terms",
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-surface py-20 px-4 text-text-primary">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="font-display text-4xl md:text-6xl font-bold text-text-primary mb-6">
            How It Works
          </h1>
          <p className="text-lg md:text-xl text-text-muted max-w-3xl mx-auto">
            Five simple steps to your luxury driving experience. From browsing
            to booking, we&apos;ve made it seamless.
          </p>
        </div>

        {/* Steps */}
        <div className="space-y-12">
          {steps.map((step) => (
            <Reveal key={step.number}>
              <Card className="p-8 md:p-12 border-border bg-surface-raised shadow-sm hover:border-accent-gold/40 transition-all">
                <div className="flex flex-col md:flex-row gap-8 items-start">
                  {/* Number Badge */}
                  <div className="flex-shrink-0">
                    <div aria-hidden="true" className="w-20 h-20 rounded-full bg-accent-gold text-accent-gold-foreground font-bold text-3xl flex items-center justify-center shadow-lg">
                      {step.number}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1">
                    <div className="flex items-center gap-4 mb-4">
                      <step.icon className="w-8 h-8 text-accent-gold" aria-hidden="true" />
                      <h2 className="text-2xl md:text-3xl font-bold text-text-primary">
                        {step.title}
                      </h2>
                    </div>
                    <p className="text-text-muted mb-6 text-lg">
                      {step.description}
                    </p>
                    <ul className="space-y-3">
                      {step.details.map((detail, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 text-text-muted"
                        >
                          <CheckCircle className="w-5 h-5 text-accent-gold shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>
            </Reveal>
          ))}
        </div>

        {/* CTA */}
        <Reveal className="text-center mt-16">
          <Button
            asChild
            size="lg"
            className="bg-accent-gold hover:bg-accent-gold/90 text-accent-gold-foreground font-semibold px-8 py-6 text-lg"
          >
            <Link href="/vehicles">
              Start Your Booking <ArrowRight className="ml-2 w-5 h-5" aria-hidden="true" />
            </Link>
          </Button>
        </Reveal>
      </div>
    </div>
  );
}
