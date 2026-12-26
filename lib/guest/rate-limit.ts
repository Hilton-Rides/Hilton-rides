/**
 * Per-IP limiter for failed guest access attempts. Requirement: 21.6
 *
 * More than `maxFailures` (10) failures from one IP within `windowMs` (15 min)
 * blocks that IP for `blockMs` (15 min). Successful lookups are not counted.
 *
 * Storage: Upstash Redis when UPSTASH_REDIS_REST_URL/TOKEN are set (shared
 * across serverless instances), otherwise a per-process in-memory map.
 * LIMITATION: the in-memory store is not shared between serverless instances or
 * restarts, so without Redis the effective limit is per instance and can be
 * bypassed by spreading requests. Configure Upstash in production.
 */

export interface FailureStore {
  /** Increment the counter at `key`, starting a `ttlMs` window on first use. Returns the new count. */
  incr(key: string, ttlMs: number): Promise<number>;
  /** True while a block marker exists at `key`. */
  isSet(key: string): Promise<boolean>;
  /** Create a block marker at `key` lasting `ttlMs`. */
  set(key: string, ttlMs: number): Promise<void>;
}

export interface GuestLimiterOptions {
  maxFailures: number;
  windowMs: number;
  blockMs: number;
}

export const GUEST_LIMIT_DEFAULTS: GuestLimiterOptions = {
  maxFailures: 10,
  windowMs: 15 * 60_000,
  blockMs: 15 * 60_000,
};

export function createInMemoryFailureStore(now: () => number = Date.now): FailureStore {
  const entries = new Map<string, { value: number; expiresAt: number }>();
  const live = (key: string) => {
    const e = entries.get(key);
    if (e && e.expiresAt <= now()) {
      entries.delete(key);
      return undefined;
    }
    return e;
  };
  return {
    async incr(key, ttlMs) {
      const e = live(key);
      if (!e) {
        entries.set(key, { value: 1, expiresAt: now() + ttlMs });
        return 1;
      }
      e.value += 1;
      return e.value;
    },
    async isSet(key) {
      return live(key) !== undefined;
    },
    async set(key, ttlMs) {
      entries.set(key, { value: 1, expiresAt: now() + ttlMs });
    },
  };
}

export interface GuestLimiter {
  /** True when the IP is currently blocked. Call before looking anything up. */
  isBlocked(ip: string): Promise<boolean>;
  /** Record one failed attempt. Returns true if this failure blocked the IP. */
  recordFailure(ip: string): Promise<boolean>;
}

export function createGuestLimiter(
  store: FailureStore,
  options: GuestLimiterOptions = GUEST_LIMIT_DEFAULTS,
): GuestLimiter {
  const failKey = (ip: string) => `guest:fail:${ip}`;
  const blockKey = (ip: string) => `guest:block:${ip}`;
  return {
    isBlocked: (ip) => store.isSet(blockKey(ip)),
    async recordFailure(ip) {
      const count = await store.incr(failKey(ip), options.windowMs);
      if (count > options.maxFailures) {
        await store.set(blockKey(ip), options.blockMs);
        return true;
      }
      return false;
    },
  };
}
