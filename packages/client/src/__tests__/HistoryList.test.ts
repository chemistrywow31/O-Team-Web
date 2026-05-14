import { describe, it, expect } from "vitest";
import type { Run } from "@o-team/shared";
import { groupByDay } from "../components/activity/HistoryList";

/** Minimal Run builder for tests — only fills fields groupByDay reads. */
function mkRun(
  runId: string,
  finishedAt: string | null,
  startedAt: string | null = null,
): Run {
  return {
    runId,
    finishedAt: finishedAt ? new Date(finishedAt) : null,
    startedAt: startedAt ? new Date(startedAt) : null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  } as unknown as Run;
}

describe("groupByDay", () => {
  it("groups runs by finishedAt date", () => {
    const runs: Run[] = [
      mkRun("r1", "2026-04-19T08:00:00Z"),
      mkRun("r2", "2026-04-19T20:00:00Z"),
      mkRun("r3", "2026-04-18T09:00:00Z"),
    ];
    const groups = groupByDay(runs);
    expect(groups).toHaveLength(2);
    expect(groups[0].day).toBe("2026-04-19");
    expect(groups[0].runs).toHaveLength(2);
    expect(groups[1].day).toBe("2026-04-18");
    expect(groups[1].runs).toHaveLength(1);
  });

  it("falls back to startedAt when finishedAt is null", () => {
    const runs: Run[] = [
      mkRun("r1", null, "2026-04-19T08:00:00Z"),
    ];
    const groups = groupByDay(runs);
    expect(groups[0].day).toBe("2026-04-19");
  });

  it("falls back to createdAt when both finished/started are null", () => {
    const runs: Run[] = [mkRun("r1", null, null)];
    const groups = groupByDay(runs);
    // createdAt in the fixture is 2026-01-01T00:00:00Z
    expect(groups[0].day).toBe("2026-01-01");
  });

  it("sorts groups newest-first by day", () => {
    const runs: Run[] = [
      mkRun("r1", "2026-01-02T00:00:00Z"),
      mkRun("r2", "2026-04-19T00:00:00Z"),
      mkRun("r3", "2026-03-15T00:00:00Z"),
    ];
    const groups = groupByDay(runs);
    expect(groups.map((g) => g.day)).toEqual([
      "2026-04-19",
      "2026-03-15",
      "2026-01-02",
    ]);
  });

  it("returns an empty array for empty input", () => {
    expect(groupByDay([])).toEqual([]);
  });
});
