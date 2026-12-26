"use client";

/**
 * WhatsApp Button Component
 * Floating button for WhatsApp concierge support
 * Requirements: 10.1, 10.2, 23.4
 *
 * Hover and press scale are token CSS gated by `motion-safe:`, so they are
 * off under prefers-reduced-motion (premium-redesign Requirement 22.4). No
 * animation library is loaded for this button.
 */

import { MessageCircle } from "lucide-react";

interface WhatsAppButtonProps {
  phoneNumber?: string;
  message?: string;
}

export function WhatsAppButton({
  phoneNumber = "+2348012345678",
  message = "Hello! I'd like to inquire about luxury car rentals at Hilton Rides.",
}: WhatsAppButtonProps) {
  const handleClick = () => {
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phoneNumber.replace(/[^0-9]/g, "")}?text=${encodedMessage}`;
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-50 w-14 h-14 sm:w-16 sm:h-16 bg-accent-gold hover:bg-accent-gold/90 text-accent-gold-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-full shadow-lg flex items-center justify-center transition-[background-color,transform] duration-(--dur-fast) ease-(--ease) motion-safe:hover:[transform:scale(1.1)] motion-safe:active:[transform:scale(0.95)] touch-target"
      aria-label="Contact us on WhatsApp for concierge support"
    >
      <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
    </button>
  );
}
