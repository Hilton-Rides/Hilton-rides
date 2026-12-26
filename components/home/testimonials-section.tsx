/**
 * Homepage testimonials (Requirements 1.8, 4.4, 14.10, 21.1).
 *
 * Server Component: static quotes, semantic tokens only, lucide star icons
 * with a text rating for assistive technology, and no client JavaScript.
 * The quotes name no specific vehicle model.
 */
import { Star } from "lucide-react";

export const TESTIMONIALS_HEADING = "What our clients say";

export interface Testimonial {
  name: string;
  role: string;
  /** Whole stars out of 5. */
  rating: number;
  quote: string;
}

export const TESTIMONIALS: readonly Testimonial[] = [
  {
    name: "Adebayo Johnson",
    role: "Business Executive",
    rating: 5,
    quote:
      "Exceptional service! The car was immaculate, and the chauffeur was professional. Perfect for my business meetings.",
  },
  {
    name: "Sarah Williams",
    role: "Hotel Guest",
    rating: 5,
    quote:
      "Seamless booking experience and the vehicle exceeded expectations. The loyalty program is a great bonus!",
  },
  {
    name: "Chukwudi Okafor",
    role: "Event Organizer",
    rating: 5,
    quote: "Used Hilton-Rides for a corporate event. The fleet was stunning.",
  },
];

const MAX_RATING = 5;

export function TestimonialsSection() {
  return (
    <section
      aria-labelledby="home-testimonials-title"
      className="bg-surface px-4 py-16 text-text-primary sm:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-accent-gold">
            Testimonials
          </p>
          <h2 id="home-testimonials-title" className="mb-3 text-balance">
            {TESTIMONIALS_HEADING}
          </h2>
          <p className="text-lg text-text-muted">
            Trusted by discerning travellers and business professionals.
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <li key={t.name} className="h-full">
              <figure className="flex h-full flex-col rounded-2xl border border-border bg-surface-raised p-6 md:p-8">
                <div
                  role="img"
                  aria-label={`Rated ${t.rating} out of ${MAX_RATING}`}
                  className="mb-4 flex gap-1 text-accent-gold"
                >
                  {Array.from({ length: MAX_RATING }, (_, i) => (
                    <Star
                      key={i}
                      className={i < t.rating ? "size-5 fill-current" : "size-5"}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <blockquote className="mb-6 flex-1 text-lg text-text-primary">
                  <p>&ldquo;{t.quote}&rdquo;</p>
                </blockquote>
                <figcaption className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-accent-gold/40 font-display text-lg text-accent-gold"
                  >
                    {t.name.charAt(0)}
                  </span>
                  <span>
                    <span className="block font-semibold text-text-primary">{t.name}</span>
                    <span className="block text-sm text-text-muted">{t.role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
