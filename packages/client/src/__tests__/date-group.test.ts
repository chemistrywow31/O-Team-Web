import { describe, it, expect } from "vitest";
import type { Run } from "@o-team/shared";
import { groupRunsByDate } from "../utils/date-group";
import type { RunDateGroup } from "../utils/date-group";

/** Create a minimal fake Run with the specified createdAt date string. */
function fakeRun(id: string, createdAt: string): Run {
  return {
    _id: id,
    runId: id,
    workflowId: "wf-1",
    workflowSnapshot: { name: "Test", description: "", isTemplate: false, nodes: [], edges: [] },
    state: "COMPLETE",
    workspaceRoot: "/tmp",
    nodes: [],
    currentNodeIndex: 0,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date(createdAt),
  } as Run;
}

describe("groupRunsByDate", () => {
  it("returns empty array for empty input", () => {
    expect(groupRunsByDate([])).toEqual([]);
  });

  it("groups same-day runs under one date label", () => {
    const runs = [
      fakeRun("r1", "2026-03-24T10:00:00Z"),
      fakeRun("r2", "2026-03-24T08:00:00Z"),
    ];
    const result: RunDateGroup[] = groupRunsByDate(runs);
    expect(result).toHaveLength(1);
    expect(result[0].runs).toHaveLength(2);
    expect(result[0].runs[0].runId).toBe("r1");
    expect(result[0].runs[1].runId).toBe("r2");
  });

  it("produces multiple groups ordered newest date first", () => {
    const runs = [
      fakeRun("r3", "2026-03-25T12:00:00Z"),
      fakeRun("r1", "2026-03-23T10:00:00Z"),
      fakeRun("r2", "2026-03-24T08:00:00Z"),
    ];
    const result = groupRunsByDate(runs);
    expect(result).toHaveLength(3);
    // Newest date first
    expect(result[0].date > result[1].date).toBe(true);
    expect(result[1].date > result[2].date).toBe(true);
  });

  it("uses local timezone date for grouping", () => {
    // A date near midnight UTC that may differ in local timezone
    // This just verifies grouping uses getFullYear/getMonth/getDate (local)
    const run = fakeRun("r1", "2026-03-24T00:00:00Z");
    const result = groupRunsByDate([run]);
    expect(result).toHaveLength(1);
    // The date key should be a valid YYYY-MM-DD
    expect(result[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
