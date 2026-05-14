import { describe, it, expect } from "vitest";
import { Cron } from "croner";

/**
 * Lightweight contract tests for the cron library we rely on. These don't
 * exercise the ScheduleService (which requires a live Mongo), but pin down
 * the specific croner behaviors that ScheduleService depends on, so a
 * dependency upgrade that quietly changes semantics fails here first.
 */
describe("croner contract", () => {
  it("accepts a valid 5-field cron expression and computes nextRun", () => {
    const c = new Cron("0 9 * * 1-5", { paused: true });
    const next = c.nextRun();
    c.stop();
    expect(next).toBeInstanceOf(Date);
  });

  it("throws synchronously on a malformed expression", () => {
    expect(() => new Cron("not-a-cron", { paused: true })).toThrow();
  });

  it("accepts an IANA timezone option", () => {
    const c = new Cron("0 9 * * *", { paused: true, timezone: "Asia/Taipei" });
    const next = c.nextRun();
    c.stop();
    expect(next).toBeInstanceOf(Date);
  });

  it("rejects an invalid timezone by throwing on nextRun()", () => {
    // croner 10.x defers timezone validation until fire-time lookup; our
    // ScheduleService.assertValidCron calls nextRun() right after construction,
    // so a bogus TZ still surfaces as an INVALID_CRON ServiceError.
    const c = new Cron("0 9 * * *", { paused: true, timezone: "Not/AZone" });
    expect(() => c.nextRun()).toThrow();
    c.stop();
  });
});
