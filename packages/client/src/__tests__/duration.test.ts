import { describe, it, expect, vi, afterEach } from "vitest";
import { formatDuration } from "../utils/duration";

describe("formatDuration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns '-' when startedAt is null", () => {
    expect(formatDuration(null, null)).toBe("-");
  });

  it("returns elapsed since startedAt when finishedAt is null", () => {
    // Mock Date.now to return a fixed time
    const now = new Date("2026-03-24T10:02:30Z").getTime();
    vi.spyOn(Date, "now").mockReturnValue(now);

    const startedAt = "2026-03-24T10:00:00Z";
    expect(formatDuration(startedAt, null)).toBe("2m 30s");
  });

  it("returns '0s' when duration is 0 seconds", () => {
    const t = "2026-03-24T10:00:00Z";
    expect(formatDuration(t, t)).toBe("0s");
  });

  it("returns '1m 30s' for 90 seconds", () => {
    const start = "2026-03-24T10:00:00Z";
    const end = "2026-03-24T10:01:30Z";
    expect(formatDuration(start, end)).toBe("1m 30s");
  });

  it("returns '1h 1m' for 3661 seconds", () => {
    const start = new Date("2026-03-24T10:00:00Z");
    const end = new Date(start.getTime() + 3661 * 1000);
    expect(formatDuration(start, end)).toBe("1h 1m");
  });

  it("returns seconds only for durations under a minute", () => {
    const start = "2026-03-24T10:00:00Z";
    const end = "2026-03-24T10:00:45Z";
    expect(formatDuration(start, end)).toBe("45s");
  });

  it("accepts Date objects as well as strings", () => {
    const start = new Date("2026-03-24T10:00:00Z");
    const end = new Date("2026-03-24T10:05:00Z");
    expect(formatDuration(start, end)).toBe("5m 0s");
  });
});
