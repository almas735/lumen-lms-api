import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createRateLimiter } from "./rateLimit";

function limiter() {
  return createRateLimiter({ windowMs: 1000, max: 3, code: "TOO_MANY_ATTEMPTS", message: "Slow down" });
}

describe("createRateLimiter", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2030-01-15T12:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });

  it("allows attempts up to the limit and blocks the next one with a 429", () => {
    const l = limiter();
    l.attempt("a"); l.attempt("a"); l.attempt("a");
    expect(function () { l.attempt("a"); }).toThrowError("Slow down");
    try { l.attempt("a"); } catch (e) { expect((e as { statusCode: number }).statusCode).toBe(429); }
  });

  it("counts each key separately", () => {
    const l = limiter();
    l.attempt("a"); l.attempt("a"); l.attempt("a");
    expect(function () { l.attempt("b"); }).not.toThrow();
  });

  it("starts a new window once the old one has passed", () => {
    const l = limiter();
    l.attempt("a"); l.attempt("a"); l.attempt("a");
    vi.setSystemTime(new Date("2030-01-15T12:00:02Z"));
    expect(function () { l.attempt("a"); }).not.toThrow();
  });

  it("forgets a key when it is cleared", () => {
    const l = limiter();
    l.attempt("a"); l.attempt("a"); l.attempt("a");
    l.clear("a");
    expect(function () { l.attempt("a"); }).not.toThrow();
  });

  it("only counts what is recorded when check and record are used separately", () => {
    const l = limiter();
    for (let i = 0; i < 10; i++) l.check("a");
    l.record("a"); l.record("a"); l.record("a");
    expect(function () { l.check("a"); }).toThrowError("Slow down");
  });
});
