import { describe, it, expect } from "vitest";
import { formatCost, formatDurationMs } from "../utils/format";

describe("formatCost", () => {
  it("returns null for 0", () => {
    expect(formatCost(0)).toBeNull();
  });

  it("returns null for undefined", () => {
    expect(formatCost(undefined)).toBeNull();
  });

  it("returns null for null", () => {
    expect(formatCost(null)).toBeNull();
  });

  it("returns null for negative values", () => {
    expect(formatCost(-1)).toBeNull();
  });

  it("returns '$0.05' for 0.05", () => {
    expect(formatCost(0.05)).toBe("$0.05");
  });

  it("returns '$0.0050' for sub-cent values (4 decimal places)", () => {
    expect(formatCost(0.005)).toBe("$0.0050");
  });

  it("returns '$1.50' for 1.5", () => {
    expect(formatCost(1.5)).toBe("$1.50");
  });

  it("returns '$10.00' for 10", () => {
    expect(formatCost(10)).toBe("$10.00");
  });
});

describe("formatDurationMs", () => {
  it("returns null for 0", () => {
    expect(formatDurationMs(0)).toBeNull();
  });

  it("returns null for undefined", () => {
    expect(formatDurationMs(undefined)).toBeNull();
  });

  it("returns null for null", () => {
    expect(formatDurationMs(null)).toBeNull();
  });

  it("returns null for negative values", () => {
    expect(formatDurationMs(-100)).toBeNull();
  });

  it("returns '<1s' for 500ms", () => {
    expect(formatDurationMs(500)).toBe("<1s");
  });

  it("returns '12s' for 12000ms", () => {
    expect(formatDurationMs(12000)).toBe("12s");
  });

  it("returns '2m 30s' for 150000ms", () => {
    expect(formatDurationMs(150000)).toBe("2m 30s");
  });

  it("returns '1h 2m' for 3720000ms", () => {
    expect(formatDurationMs(3720000)).toBe("1h 2m");
  });

  it("returns '1s' for exactly 1000ms", () => {
    expect(formatDurationMs(1000)).toBe("1s");
  });
});
