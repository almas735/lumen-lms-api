import { AppError } from "../middleware/errorHandler";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  code: string;
  message: string;
}

// A fixed-window limiter that keeps its counters in memory. The counters reset when the server restarts and are not
// shared between servers (see docs/known-issues.md in the web repository).
export function createRateLimiter(options: RateLimitOptions) {
  const entries = new Map<string, { count: number; resetAt: number }>();

  function live(key: string, now: number) {
    const entry = entries.get(key);
    return entry && entry.resetAt > now ? entry : undefined;
  }

  // Throws a 429 when this key has already used up its attempts in the current window.
  function check(key: string) {
    const entry = live(key, Date.now());
    if (entry && entry.count >= options.max) {
      throw new AppError(429, options.code, options.message);
    }
  }

  // Counts one attempt.
  function record(key: string) {
    const now = Date.now();
    if (entries.size > 5000) {
      entries.forEach(function (value, k) { if (value.resetAt <= now) entries.delete(k); });
    }
    const entry = live(key, now) ?? { count: 0, resetAt: now + options.windowMs };
    entry.count += 1;
    entries.set(key, entry);
  }

  return {
    check: check,
    record: record,
    // For endpoints where every call counts: refuse when over the limit, otherwise count it.
    attempt: function (key: string) { check(key); record(key); },
    clear: function (key: string) { entries.delete(key); },
  };
}
