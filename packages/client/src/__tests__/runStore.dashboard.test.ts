/**
 * Dashboard-specific tests for runStore extensions.
 * Tests fetchDashboardRuns, removeDashboardRun, updateDashboardRun.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Run } from "@o-team/shared";

vi.mock("../lib/runs-api", () => ({
  createRun: vi.fn(),
  fetchRun: vi.fn(),
  fetchRuns: vi.fn(),
  approveNode: vi.fn(),
  rerunNode: vi.fn(),
  cancelRun: vi.fn(),
  deleteRun: vi.fn(),
}));

import * as runsApi from "../lib/runs-api";
import { useRunStore } from "../stores/runStore";

const mockFetchRuns = vi.mocked(runsApi.fetchRuns);

const makeRun = (overrides: Partial<Run> = {}): Run => ({
  _id: "run-abc",
  runId: "2026-03-23-001",
  workflowId: "wf-def456",
  workflowSnapshot: {
    _id: "wf-def456",
    name: "Test Workflow",
    description: "",
    isTemplate: false,
    nodes: [],
    edges: [],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  },
  taskName: "task-001",
  state: "RUNNING" as const,
  workspaceRoot: "/data/runs/2026-03-23-001/workspace",
  nodes: [
    {
      id: "node-1",
      teamId: "team-abc",
      teamSlug: "test-team",
      label: "Test Node",
      state: "RUNNING" as const,
      autoProceed: false,
      command: "echo hello",
      workingDir: "",
      timeoutSeconds: 300,
      log: {
        rawLogPath: "",
        cleanLogPath: "",
        exitCode: null,
        startedAt: null,
        finishedAt: null,
      },
      costUsd: 0,
      durationMs: 0,
    },
  ],
  currentNodeIndex: 0,
  startedAt: new Date("2026-03-23T10:00:00Z"),
  finishedAt: null,
  createdAt: new Date("2026-03-23"),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  useRunStore.setState({
    dashboardRuns: [],
    dashboardLoading: false,
  });
});

describe("dashboardRuns initial state", () => {
  it("has dashboardRuns=[] and dashboardLoading=false", () => {
    const state = useRunStore.getState();
    expect(state.dashboardRuns).toEqual([]);
    expect(state.dashboardLoading).toBe(false);
  });
});

describe("fetchDashboardRuns", () => {
  it("calls fetchRuns for RUNNING and PAUSED in parallel", async () => {
    const runningRun = makeRun({ runId: "2026-03-23-001", state: "RUNNING" });
    const pausedRun = makeRun({ runId: "2026-03-23-002", state: "PAUSED", startedAt: new Date("2026-03-23T09:00:00Z") });

    mockFetchRuns
      .mockResolvedValueOnce({ runs: [runningRun], total: 1 })
      .mockResolvedValueOnce({ runs: [pausedRun], total: 1 });

    await useRunStore.getState().fetchDashboardRuns();

    expect(mockFetchRuns).toHaveBeenCalledTimes(2);
    expect(mockFetchRuns).toHaveBeenCalledWith({ state: "RUNNING" });
    expect(mockFetchRuns).toHaveBeenCalledWith({ state: "PAUSED" });
  });

  it("merges RUNNING and PAUSED results and sorts by startedAt descending", async () => {
    const olderRun = makeRun({ runId: "2026-03-23-001", startedAt: new Date("2026-03-23T09:00:00Z"), state: "RUNNING" });
    const newerRun = makeRun({ runId: "2026-03-23-002", startedAt: new Date("2026-03-23T10:00:00Z"), state: "PAUSED" });

    mockFetchRuns
      .mockResolvedValueOnce({ runs: [olderRun], total: 1 })
      .mockResolvedValueOnce({ runs: [newerRun], total: 1 });

    await useRunStore.getState().fetchDashboardRuns();

    const { dashboardRuns } = useRunStore.getState();
    expect(dashboardRuns).toHaveLength(2);
    // Newer run first (descending by startedAt)
    expect(dashboardRuns[0].runId).toBe("2026-03-23-002");
    expect(dashboardRuns[1].runId).toBe("2026-03-23-001");
  });

  it("sets dashboardLoading true during fetch and false after", async () => {
    let resolveRunning: (v: { runs: Run[]; total: number }) => void;
    const pendingRunning = new Promise<{ runs: Run[]; total: number }>((r) => { resolveRunning = r; });
    mockFetchRuns
      .mockReturnValueOnce(pendingRunning)
      .mockResolvedValueOnce({ runs: [], total: 0 });

    const fetchPromise = useRunStore.getState().fetchDashboardRuns();
    expect(useRunStore.getState().dashboardLoading).toBe(true);

    resolveRunning!({ runs: [], total: 0 });
    await fetchPromise;

    expect(useRunStore.getState().dashboardLoading).toBe(false);
  });

  it("sets dashboardLoading=false and throws on API failure", async () => {
    mockFetchRuns.mockRejectedValue(new Error("Network error"));

    await expect(useRunStore.getState().fetchDashboardRuns()).rejects.toThrow("Network error");
    expect(useRunStore.getState().dashboardLoading).toBe(false);
  });

  it("handles runs with null startedAt by placing them last", async () => {
    const runWithDate = makeRun({ runId: "2026-03-23-001", startedAt: new Date("2026-03-23T10:00:00Z"), state: "RUNNING" });
    const runWithoutDate = makeRun({ runId: "2026-03-23-002", startedAt: null, state: "PAUSED" });

    mockFetchRuns
      .mockResolvedValueOnce({ runs: [runWithDate], total: 1 })
      .mockResolvedValueOnce({ runs: [runWithoutDate], total: 1 });

    await useRunStore.getState().fetchDashboardRuns();

    const { dashboardRuns } = useRunStore.getState();
    expect(dashboardRuns[0].runId).toBe("2026-03-23-001");
    expect(dashboardRuns[1].runId).toBe("2026-03-23-002");
  });
});

describe("removeDashboardRun", () => {
  it("removes the run with matching runId from dashboardRuns", () => {
    const run1 = makeRun({ runId: "2026-03-23-001" });
    const run2 = makeRun({ runId: "2026-03-23-002" });
    useRunStore.setState({ dashboardRuns: [run1, run2] });

    useRunStore.getState().removeDashboardRun("2026-03-23-001");

    const { dashboardRuns } = useRunStore.getState();
    expect(dashboardRuns).toHaveLength(1);
    expect(dashboardRuns[0].runId).toBe("2026-03-23-002");
  });

  it("does nothing if runId not in dashboardRuns", () => {
    const run1 = makeRun({ runId: "2026-03-23-001" });
    useRunStore.setState({ dashboardRuns: [run1] });

    useRunStore.getState().removeDashboardRun("nonexistent");

    expect(useRunStore.getState().dashboardRuns).toHaveLength(1);
  });

  it("produces empty array when last run is removed", () => {
    const run1 = makeRun({ runId: "2026-03-23-001" });
    useRunStore.setState({ dashboardRuns: [run1] });

    useRunStore.getState().removeDashboardRun("2026-03-23-001");

    expect(useRunStore.getState().dashboardRuns).toEqual([]);
  });
});

describe("updateDashboardRun", () => {
  it("updates the matching run with provided partial updates", () => {
    const run1 = makeRun({ runId: "2026-03-23-001", state: "RUNNING" });
    useRunStore.setState({ dashboardRuns: [run1] });

    useRunStore.getState().updateDashboardRun("2026-03-23-001", { state: "PAUSED" });

    const { dashboardRuns } = useRunStore.getState();
    expect(dashboardRuns[0].state).toBe("PAUSED");
  });

  it("preserves unmodified fields when applying partial update", () => {
    const run1 = makeRun({ runId: "2026-03-23-001", state: "RUNNING" });
    useRunStore.setState({ dashboardRuns: [run1] });

    useRunStore.getState().updateDashboardRun("2026-03-23-001", { state: "PAUSED" });

    const { dashboardRuns } = useRunStore.getState();
    expect(dashboardRuns[0].runId).toBe("2026-03-23-001");
    expect(dashboardRuns[0].workflowSnapshot.name).toBe("Test Workflow");
  });

  it("does nothing when runId is not found", () => {
    const run1 = makeRun({ runId: "2026-03-23-001" });
    useRunStore.setState({ dashboardRuns: [run1] });

    useRunStore.getState().updateDashboardRun("nonexistent", { state: "COMPLETE" });

    expect(useRunStore.getState().dashboardRuns[0].state).toBe("RUNNING");
  });

  it("updates node state within a run", () => {
    const run1 = makeRun({ runId: "2026-03-23-001" });
    useRunStore.setState({ dashboardRuns: [run1] });

    const updatedNodes = [{ ...run1.nodes[0], state: "COMPLETE" as const }];
    useRunStore.getState().updateDashboardRun("2026-03-23-001", { nodes: updatedNodes });

    expect(useRunStore.getState().dashboardRuns[0].nodes[0].state).toBe("COMPLETE");
  });
});
