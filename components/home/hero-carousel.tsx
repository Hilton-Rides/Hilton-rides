"use client";

/**
 * Hero_Carousel island (Swiper). Receives slides already selected and ordered
 * on the server (Requirements 9.1-9.4) and renders every slide in the server
 * markup. Slide 0 is the active slide in the server HTML and on the first
 * client render (Requirement 10.9): the active index starts at 0 and nothing
 * read during render depends on the browser (no window, matchMedia or random).
 *
 * Images: slide 0 loads with high fetch priority, every other slide lazily
 * (9.6); `sizes` matches the full-bleed slide width (9.7); the section has a
 * fixed height per breakpoint so nothing moves when images arrive (9.8); a
 * failed image is swapped for the Brand_Placeholder inside the same box (11.6).
 *
 * Interaction (Requirements 10.1-10.8):
 * - Autoplay advances every `HERO_AUTOPLAY_MS` while there is more than one
 *   slide, reduced motion is off, the pointer is not over the carousel and
 *   focus is not inside it. The timer is a plain React effect so the server
 *   render and the first client render are identical (10.9).
 * - Previous/next, pagination, Arrow Left/Right and a completed swipe stop
 *   autoplay for the rest of the page view. From that point every slide change
 *   is user-caused, so the polite live region announces it; autoplay changes
 *   are never announced.
 * - Reduced motion is read after mount (matchMedia) and turns autoplay off and
 *   the slide transition speed to 0.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
// Per-icon entry points: only these six icons reach the client bundle.
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { GasPump } from "@phosphor-icons/react/dist/csr/GasPump";
import { GearSix } from "@phosphor-icons/react/dist/csr/GearSix";
import { Users } from "@phosphor-icons/react/dist/csr/Users";
import type { HeroSlide, HeroSpecKey } from "@/lib/fleet/hero";
import { VehicleImage as Image } from "@/components/fleet/vehicle-image";

import "swiper/css";

export type { HeroSlide } from "@/lib/fleet/hero";

export interface HeroCarouselProps {
  slides: HeroSlide[];
}

/** Brand_Placeholder shown when a slide image fails to load (Requirement 11.6). */
export const BRAND_PLACEHOLDER_SRC = "/images/brand-placeholder.svg";

/**
 * The hero is full-bleed at every breakpoint, so the rendered slide width is
 * the viewport width on mobile, tablet and desktop (Requirement 9.7). The
 * browser picks the srcset candidate for that width times the pixel ratio.
 */
export const HERO_IMAGE_SIZES = "100vw";

/** Fixed section height per breakpoint, reserved before images load (Requirement 9.8). */
export const HERO_HEIGHT_CLASS = "h-150 md:h-160 lg:h-170";

/**
 * Loading props for a slide image (Requirement 9.6). Slide 0 is preloaded
 * (`priority`) and fetched with high priority; every other slide is lazy.
 * `priority` alone does not set `fetchpriority` on the img in Next 15.
 */
export function heroImageLoading(
  index: number,
): { priority: true; fetchPriority: "high" } | { loading: "lazy" } {
  return index === 0 ? { priority: true, fetchPriority: "high" } : { loading: "lazy" };
}

/** Autoplay interval (Requirement 10.1). */
export const HERO_AUTOPLAY_MS = 6000;

/** Slide transition duration when reduced motion is off; 0 when it is on (10.4). */
export const HERO_TRANSITION_MS = 600;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Reduced_Motion_Preference, read only after mount so the server render and
 * the first client render agree (Requirement 10.9). Follows live changes.
 */
function useReducedMotionAfterMount(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    setReduced(mql.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

const SPEC_ICONS: Record<HeroSpecKey, typeof Users> = {
  passengers: Users,
  transmission: GearSix,
  fuel: GasPump,
};

const ctaBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

const navButton =
  "flex h-11 w-11 items-center justify-center rounded-full border border-accent-gold-on-inverse/40 bg-surface-inverse/60 text-accent-gold-on-inverse transition-colors hover:bg-surface-inverse/80 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

interface HeroSlideImageProps {
  src: string;
  alt: string;
  index: number;
}

/** True after the first client render; false on the server and while hydrating. */
function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/**
 * Class that holds back a later slide's image until the island has mounted.
 * `loading="lazy"` alone is not enough: browsers fetch a lazy image that sits
 * just beside the viewport, so slide 1 competed with the slide 0 image (the
 * LCP element) for bandwidth on slow networks (Requirement 24.5). A lazy
 * image with `display: none` is not fetched. Later slides are off screen
 * until the carousel moves, which needs the hydrated island anyway. The img
 * stays in the server HTML with `loading="lazy"` (Requirement 9.6), and the
 * server and first client render match (Requirement 10.9).
 */
export function heroImageHoldClass(index: number, mounted: boolean): string {
  return index > 0 && !mounted ? "hidden" : "";
}

/** Slide photograph that falls back to the Brand_Placeholder in the same box. */
function HeroSlideImage({ src, alt, index }: HeroSlideImageProps) {
  const [failed, setFailed] = useState(false);
  const mounted = useMounted();
  return (
    <Image
      src={failed ? BRAND_PLACEHOLDER_SRC : src}
      alt={alt}
      fill
      sizes={HERO_IMAGE_SIZES}
      {...heroImageLoading(index)}
      unoptimized={failed}
      onError={() => setFailed(true)}
      data-fallback={failed ? "true" : undefined}
      className={`object-cover ${heroImageHoldClass(index, mounted)}`.trim()}
    />
  );
}

interface HeroSlideContentProps {
  slide: HeroSlide;
  index: number;
  count: number;
  active: boolean;
}

function HeroSlideContent({ slide, index, count, active }: HeroSlideContentProps) {
  const eyebrow = [slide.categoryLabel, String(slide.year)].filter(Boolean).join(" · ");
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={`Slide ${index + 1} of ${count}`}
      aria-hidden={active ? undefined : true}
      inert={!active}
      data-active={active ? "true" : "false"}
      className="relative h-full w-full overflow-hidden"
    >
      <HeroSlideImage src={slide.image.src} alt={slide.image.alt} index={index} />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-surface-inverse via-surface-inverse/60 to-surface-inverse/10 md:bg-linear-to-r md:from-surface-inverse/90 md:via-surface-inverse/50 md:to-transparent"
      />

      <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-28 pt-24 sm:pb-20 sm:px-6 md:justify-center md:pb-16 lg:px-8 lg:pt-28">
        <div className="max-w-2xl space-y-3">
          {eyebrow && (
            <p className="text-sm font-semibold uppercase tracking-widest text-accent-gold-on-inverse">
              {eyebrow}
            </p>
          )}
          <h2 className="line-clamp-2 text-balance text-text-on-inverse">{slide.title}</h2>
          {slide.description && (
            <p className="line-clamp-3 text-text-on-inverse-muted md:line-clamp-none">
              {slide.description}
            </p>
          )}
          {slide.specs.length > 0 && (
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-on-inverse">
              {slide.specs.map((spec) => {
                const Icon = SPEC_ICONS[spec.key];
                return (
                  <li key={spec.key} className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-accent-gold-on-inverse" aria-hidden="true" />
                    <span className="sr-only">{spec.label}: </span>
                    {spec.value}
                    {spec.key === "passengers" && <span aria-hidden="true"> passengers</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-lg font-semibold text-text-on-inverse">
            {slide.priceLabel}
            {!slide.isSample && (
              <span className="text-sm font-normal text-text-on-inverse-muted"> / day</span>
            )}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={slide.detailsHref}
              className={`${ctaBase} border-2 border-accent-gold-on-inverse font-semibold text-accent-gold-on-inverse transition-colors hover:bg-accent-gold-on-inverse/10`}
            >
              View Details
              <span className="sr-only"> for {slide.title}</span>
            </Link>
            <Link href={slide.primaryCta.href} className={`btn-primary ${ctaBase}`}>
              {slide.primaryCta.label}
              <span className="sr-only"> {slide.title}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroCarousel({ slides }: HeroCarouselProps) {
  // Starts at 0 on the server and on the first client render (Requirement 10.9).
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  // Set by any user navigation; autoplay stays off for the rest of the page view (10.3).
  const [userControlled, setUserControlled] = useState(false);
  const reducedMotion = useReducedMotionAfterMount();
  const swiperRef = useRef<SwiperInstance | null>(null);
  const swipingRef = useRef(false);
  const count = slides.length;
  const multiple = count > 1;
  const speed = reducedMotion ? 0 : HERO_TRANSITION_MS;

  const goTo = useCallback(
    (index: number) => {
      const swiper = swiperRef.current;
      if (swiper && !swiper.destroyed) swiper.slideTo(index, speed);
      else setActiveIndex(index);
    },
    [speed],
  );

  /** User-initiated navigation: stops autoplay and enables announcements (10.3, 10.8). */
  const navigate = useCallback(
    (index: number) => {
      setUserControlled(true);
      goTo(((index % count) + count) % count);
    },
    [count, goTo],
  );

  // Keep the live instance in step with the reduced-motion speed (10.4).
  useEffect(() => {
    const swiper = swiperRef.current;
    if (swiper && !swiper.destroyed) swiper.params.speed = speed;
  }, [speed]);

  const autoplayActive = multiple && !reducedMotion && !userControlled && !hovered && !focusWithin;

  // One timer per shown slide; re-armed after every change and after a pause ends (10.1, 10.2).
  useEffect(() => {
    if (!autoplayActive) return;
    const timer = window.setTimeout(() => {
      goTo(activeIndex === count - 1 ? 0 : activeIndex + 1);
    }, HERO_AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoplayActive, activeIndex, count, goTo]);

  if (count === 0) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!multiple) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigate(activeIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      navigate(activeIndex + 1);
    }
  };

  const onBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) setFocusWithin(false);
  };

  const active = slides[activeIndex];
  const announcement = userControlled
    ? `Slide ${activeIndex + 1} of ${count}: ${active.title}`
    : "";

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured vehicles"
      onPointerEnter={(event) => {
        // A touch tap is not "pointer over"; only hovering pointers pause (10.2).
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocusWithin(true)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      data-autoplay={autoplayActive ? "running" : "paused"}
      className={`relative w-full overflow-hidden bg-surface-inverse text-text-on-inverse ${HERO_HEIGHT_CLASS}`}
    >
      <Swiper
        initialSlide={0}
        rewind={multiple}
        allowTouchMove={multiple}
        speed={speed}
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        onSlideChange={(swiper) => setActiveIndex(swiper.activeIndex)}
        onSliderFirstMove={() => {
          swipingRef.current = true;
        }}
        onTouchEnd={() => {
          // A drag that moved the slider counts as a completed swipe (10.3, 10.7).
          if (swipingRef.current) setUserControlled(true);
          swipingRef.current = false;
        }}
        className="h-full w-full"
      >
        {slides.map((slide, index) => (
          <SwiperSlide key={slide.id}>
            <HeroSlideContent
              slide={slide}
              index={index}
              count={count}
              active={index === activeIndex}
            />
          </SwiperSlide>
        ))}
      </Swiper>

      {multiple && (
        <div className="absolute inset-x-0 bottom-4 z-10 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 px-4 sm:px-6 lg:px-8">
          <div role="group" aria-label="Choose slide" className="flex flex-wrap items-center">
            {slides.map((s, index) => {
              const current = index === activeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(index)}
                  aria-label={`Show slide ${index + 1} of ${count}: ${s.title}`}
                  aria-current={current ? "true" : undefined}
                  className="group flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-2.5 rounded-full transition-all duration-(--dur) ${
                      current
                        ? "w-6 bg-accent-gold-on-inverse"
                        : "w-2.5 bg-text-on-inverse/50 group-hover:bg-text-on-inverse/80"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <div className="ml-auto flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => navigate(activeIndex - 1)}
              aria-label="Previous vehicle"
              className={navButton}
            >
              <CaretLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate(activeIndex + 1)}
              aria-label="Next vehicle"
              className={navButton}
            >
              <CaretRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Announces user-caused slide changes only; empty until the user navigates (10.8). */}
      <p aria-live="polite" aria-atomic="true" className="sr-only" data-testid="hero-live-region">
        {announcement}
      </p>
    </section>
  );
}
