/**
 * Rate Limiting Utility
 * Requirements: 53.1, 53.2, 53.3, 53.4
 *
 * Implements rate limiting for:
 * - Authentication endpoints (5 attempts per 15 min)
 * - Booking creation (3 per hour)
 * - Email sending (10 per hour)
 */

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Initialize Redis client (in-memory fallback if Upstash not configured)
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

// In-memory fallback for development
const inMemoryStore = new Map<string, { count: number; resetAt: number }>();

/**
 * In-memory rate limiter fallback
 */
function inMemoryRateLimit(
  identifier: string,
  limit: number,
  windowMs: number,
): { success: boolean; remaining: number; reset: Date } {
  const now = Date.now();
  const key = identifier;
  const entry = inMemoryStore.get(key);

  if (!entry || now > entry.resetAt) {
    // Reset window
    inMemoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      success: true,
      remaining: limit - 1,
      reset: new Date(now + windowMs),
    };
  }

  if (entry.count >= limit) {
    return {
      success: false,
      remaining: 0,
      reset: new Date(entry.resetAt),
    };
  }

  entry.count++;
  return {
    success: true,
    remaining: limit - entry.count,
    reset: new Date(entry.resetAt),
  };
}

/**
 * Authentication rate limiter: 5 attempts per 15 minutes
 * Requirement: 53.1
 */
export const authRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "15 m"),
      analytics: true,
      prefix: "ratelimit:auth",
    })
  : {
      limit: async (identifier: string) =>
        inMemoryRateLimit(identifier, 5, 15 * 60 * 1000),
    };

/**
 * Booking creation rate limiter: 3 bookings per hour
 * Requirement: 53.2
 */
export const bookingRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 h"),
      analytics: true,
      prefix: "ratelimit:booking",
    })
  : {
      limit: async (identifier: string) =>
        inMemoryRateLimit(identifier, 3, 60 * 60 * 1000),
    };

/**
 * Email sending rate limiter: 10 emails per hour
 * Requirement: 53.3
 */
export const emailRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "1 h"),
      analytics: true,
      prefix: "ratelimit:email",
    })
  : {
      limit: async (identifier: string) =>
        inMemoryRateLimit(identifier, 10, 60 * 60 * 1000),
    };

/**
 * Contact form submission rate limiter: 3 submissions per hour per user
 */
export const contactFormRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 h"),
      analytics: true,
      prefix: "ratelimit:contact",
    })
  : {
      limit: async (identifier: string) =>
        inMemoryRateLimit(identifier, 3, 60 * 60 * 1000),
    };

/**
 * Helper to get client identifier (IP address or user ID)
 */
export function getClientIdentifier(request: Request, userId?: string): string {
  if (userId) return userId;

  // Try to get IP from various headers
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const cfConnectingIp = request.headers.get("cf-connecting-ip");

  return forwarded?.split(",")[0] || realIp || cfConnectingIp || "unknown";
}

/**
 * Rate limit response helper
 * Requirement: 53.4
 */
export function rateLimitResponse(reset: Date) {
  const retryAfter = Math.ceil((reset.getTime() - Date.now()) / 1000);

  return new Response(
    JSON.stringify({
      error: "Too many requests",
      message: "Rate limit exceeded. Please try again later.",
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": retryAfter.toString(),
        "X-RateLimit-Reset": reset.toISOString(),
      },
    },
  );
}
