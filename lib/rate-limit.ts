import { createHash } from "node:crypto";

/**
 * In-memory fixed-window rate limiter. Good enough for a single-process,
 * SQLite-backed hobby server — it resets on process restart and won't
 * coordinate across multiple instances, which is an accepted trade-off here.
 */

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

// Keys contain whatever a stranger typed into the login form, so memory must
// not grow with the number of different ones. Expired windows are swept once
// this many are held, and what is kept of a key, which can be megabytes long,
// is its digest.
const SWEEP_AT = 1_000;
const digestOf = (key: string) => createHash("sha256").update(key).digest("base64");

export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }) {
  const windows = new Map<string, { count: number; startedAt: number }>();

  function sweep(now: number) {
    for (const [digest, window] of windows) {
      if (now - window.startedAt > windowMs) windows.delete(digest);
    }
  }

  return {
    /** Counts one attempt, or `cost` of them, and says whether it may go ahead. */
    take(key: string, cost = 1): RateLimitResult {
      const now = Date.now();
      const digest = digestOf(key);
      const window = windows.get(digest);

      if (!window || now - window.startedAt > windowMs) {
        if (windows.size >= SWEEP_AT) sweep(now);
        windows.set(digest, { count: cost, startedAt: now });
        return { allowed: true };
      }
      if (window.count >= max) {
        return { allowed: false, retryAfterSeconds: Math.ceil((window.startedAt + windowMs - now) / 1000) };
      }
      window.count += cost;
      return { allowed: true };
    },
    reset(key: string): void {
      windows.delete(digestOf(key));
    },
  };
}

const QUARTER_HOUR_MS = 15 * 60 * 1000;

const attempts = createRateLimiter({ windowMs: QUARTER_HOUR_MS, max: 5 });

export function checkRateLimit(key: string): boolean {
  return attempts.take(key).allowed;
}

export function resetRateLimit(key: string): void {
  attempts.reset(key);
}

/**
 * Second, more permissive ceiling keyed on IP alone (regardless of which
 * email is being attempted) so one IP can't spray many different admin
 * emails to route around the per-email:ip limit above.
 */
const ipAttempts = createRateLimiter({ windowMs: QUARTER_HOUR_MS, max: 20 });

export function checkIpRateLimit(ip: string): boolean {
  return ipAttempts.take(ip).allowed;
}
