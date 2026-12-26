/**
 * Default guest-access limiter instance (Requirement 21.6). See rate-limit.ts
 * for the storage limitation of the in-memory fallback.
 */
import "server-only";
import { Redis } from "@upstash/redis";
import { createGuestLimiter, createInMemoryFailureStore, type FailureStore } from "./rate-limit";

function redisStore(redis: Redis): FailureStore {
  return {
    async incr(key, ttlMs) {
      const n = await redis.incr(key);
      if (n === 1) await redis.pexpire(key, ttlMs);
      return n;
    },
    async isSet(key) {
      return (await redis.exists(key)) === 1;
    },
    async set(key, ttlMs) {
      await redis.set(key, "1", { px: ttlMs });
    },
  };
}

const store: FailureStore =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? redisStore(
        new Redis({
          url: process.env.UPSTASH_REDIS_REST_URL,
          token: process.env.UPSTASH_REDIS_REST_TOKEN,
        }),
      )
    : createInMemoryFailureStore();

export const guestLimiter = createGuestLimiter(store);
