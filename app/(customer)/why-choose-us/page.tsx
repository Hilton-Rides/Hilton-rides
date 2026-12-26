/**
 * Why Choose Us Page
 * Detailed benefits and features
 */

import { Card } from "@/components/ui/card";
import { LuxuryCta } from "@/components/home/luxury-cta";
import { Reveal } from "@/components/motion/reveal";
import {
  Shield,
  Clock,
  Award,
  Users,
  Star,
  CheckCircle,
  BadgeCheck,
  Headphones,
  MapPin,
  Zap,
  Heart,
} from "lucide-react";

export default function WhyChooseUsPage() {
  const benefits = [
    {
      icon: Shield,
      title: "Premium Insurance",
      description:
        "Comprehensive coverage for complete peace of mind during your journey.",
      features: [
        "Full collision damage waiver",
        "Theft protection included",
        "Third-party liability coverage",
        "Personal accident insurance available",
        "24/7 roadside assistance",
      ],
    },
    {
      icon: Clock,
      title: "24/7 Concierge",
      description:
        "Round-the-clock support via WhatsApp for any assistance you need.",
      features: [
        "Instant response via WhatsApp",
        "Multilingual support team",
        "Emergency assistance available",
        "Booking modifications anytime",
        "Real-time status updates",
      ],
    },
    {
      icon: Award,
      title: "Loyalty Rewards",
      description:
        "Earn 2% points on every booking and enjoy exclusive tier benefits.",
      features: [
        "Bronze, Silver, Gold, Platinum tiers",
        "Points never expire",
        "Automatic tier upgrades",
        "Exclusive member discounts",
        "Priority vehicle selection",
      ],
    },
    {
      icon: Users,
      title: "Professional Chauffeurs",
      description:
        "Experienced drivers available for a premium driven experience.",
      features: [
        "Licensed and background-checked",
        "Extensive local knowledge",
        "Professional appearance",
        "Multilingual capabilities",
        "Discretion and confidentiality",
      ],
    },
    {
      icon: Star,
      title: "Luxury Fleet",
      description:
        "Meticulously maintained vehicles from the world's finest brands.",
      features: [
        "Mercedes-Benz, BMW, Audi, Range Rover",
        "Regular maintenance schedule",
        "Detailed cleaning after each rental",
        "Latest models (2020 and newer)",
        "Premium interior amenities",
      ],
    },
    {
      icon: CheckCircle,
      title: "Seamless Booking",
      description:
        "Easy 5-step process with real-time availability and instant confirmation.",
      features: [
        "Real-time availability calendar",
        "Instant booking confirmation",
        "Multiple payment options",
        "Mobile-friendly interface",
        "No hidden fees",
      ],
    },
    {
      icon: BadgeCheck,
      title: "Verified Quality",
      description:
        "Every vehicle undergoes rigorous inspection before each rental.",
      features: [
        "Multi-point safety inspection",
        "Interior and exterior detailing",
        "Fuel level verification",
        "Tire and brake checks",
        "Emergency equipment included",
      ],
    },
    {
      icon: Headphones,
      title: "Customer Support",
      description:
        "Dedicated support team to assist with any questions or concerns.",
      features: [
        "Pre-booking consultation",
        "During-rental support",
        "Post-rental follow-up",
        "Feedback collection",
        "Issue resolution guarantee",
      ],
    },
    {
      icon: MapPin,
      title: "Prime Location",
      description:
        "Conveniently located at Transcorp Hilton Hotel Abuja for easy access.",
      features: [
        "Hotel lobby pickup available",
        "Airport transfer coordination",
        "Flexible pickup times",
        "Return outside business hours",
        "Valet service option",
      ],
    },
    {
      icon: Zap,
      title: "Fast Processing",
      description:
        "Quick verification and approval process to get you on the road faster.",
      features: [
        "Digital document submission",
        "Instant identity verification",
        "Pre-approved bookings",
        "Express checkout option",
        "Contactless pickup available",
      ],
    },
    {
      icon: Heart,
      title: "Guest-Focused",
      description:
        "Exclusively designed for Transcorp Hilton Hotel Abuja guests.",
      features: [
        "Special hotel guest rates",
        "Room number billing option",
        "Concierge coordination",
        "Event transportation packages",
        "Corporate account management",
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-surface py-20 px-4 text-text-primary">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="font-display text-4xl md:text-6xl font-bold text-text-primary mb-6">
            Why Choose Hilton-Rides
          </h1>
          <p className="text-lg md:text-xl text-text-muted max-w-3xl mx-auto">
            Experience the difference with our premium service and exclusive
            benefits. We&apos;re committed to providing the finest luxury car
            rental experience.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {benefits.map((benefit) => (
            <Reveal key={benefit.title} className="h-full">
              <Card className="p-8 border-border bg-surface-raised shadow-sm hover:border-accent-gold/40 hover:shadow-lg transition-shadow duration-(--dur) h-full">
                <benefit.icon
                  className="w-12 h-12 text-accent-gold mb-4"
                  aria-hidden="true"
                />
                <h2 className="text-xl font-bold text-text-primary mb-3">
                  {benefit.title}
                </h2>
                <p className="text-text-muted mb-6">
                  {benefit.description}
                </p>
                <ul className="space-y-2">
                  {benefit.features.map((feature, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm text-text-muted"
                    >
                      <CheckCircle className="w-4 h-4 text-accent-gold shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          ))}
        </div>

        {/* Closing call to action: the shared Luxury_CTA (Requirement 20). */}
        <Reveal>
          <LuxuryCta className="rounded-2xl" />
        </Reveal>
      </div>
    </div>
  );
}
