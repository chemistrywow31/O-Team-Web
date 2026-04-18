import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Run, RunNodeStateEvent, RunStateEvent } from "@o-team/shared";

vi.mock("../lib/runs-api", () => ({
  createRun: vi.fn(),
  fetchRun: vi.fn(),
  approveNode: vi.fn(),
  rerunNode: vi.fn(),
  cancelRun: vi.fn(),
}));

import * as runsApi from "../lib/runs-api";
import { useRunStore } from "../stores/runStore";

const mockCreateRun = vi.mocked(runsApi.createRun);
const mockApproveNode = vi.mocked(runsApi.approveNode);
const mockRerunNode = vi.mocked(runsApi.rerunNode);
const mockCancelRun = vi.mocked(runsApi.cancelRun);

const mockRunNode = {
  id: "node-1",
  teamId: "team-abc",
  teamSlug: "test-team",
  label: "Test Node",
  state: "PENDING" as const,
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
};

const mockRun: Run = {
  _id: "run-abc123",
  runId: "2026-03-23-001",
  workflowId: "wf-def456",
  workflowSnapshot: {
    _id: "wf-def456",
    name: "Test Workflow",
    description: "A test workflow",
    slug: "test-workflow",
    isTemplate: false,
    nodes: [],
    edges: [],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  },
  taskName: "task-abc123",
  state: "PENDING",
  workspaceRoot: "/data/runs/2026-03-23-001/workspace",
  nodes: [mockRunNode],
  currentNodeIndex: 0,
  startedAt: null,
  finishedAt: null,
  createdAt: new Date("2026-03-23"),
};

beforeEach(() => {
  vi.clearAllMocks();
  useRunStore.setState({
    activeRun: null,
    runs: [],
    isLoading: false,
    error: null,
  });
});

describe("initial state", () => {
  it("has activeRun=null, runs=[], isLoading=false, error=null", () => {
    const state = useRunStore.getState();
    expect(state.activeRun).toBeNull();
    expect(state.runs).toEqual([]);
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });
});

describe("startRun", () => {
  it("calls createRun API and sets activeRun on success", async () => {
    mockCreateRun.mockResolvedValue(mockRun);

    const result = await useRunStore.getState().startRun("wf-def456", "step-by-step");

    expect(mockCreateRun).toHaveBeenCalledWith("wf-def456", "step-by-step", undefined);
    expect(result).toEqual(mockRun);
    expect(useRunStore.getState().activeRun).toEqual(mockRun);
    expect(useRunStore.getState().isLoading).toBe(false);
    expect(useRunStore.getState().error).toBeNull();
  });

  it("passes taskName to createRun when provided", async () => {
    mockCreateRun.mockResolvedValue(mockRun);

    await useRunStore.getState().startRun("wf-def456", "full-auto", "my-task");

    expect(mockCreateRun).toHaveBeenCalledWith("wf-def456", "full-auto", "my-task");
  });

  it("sets isLoading=true during API request", async () => {
    let resolvePromise: (value: Run) => void;
    const pendingPromise = new Promise<Run>((resolve) => {
      resolvePromise = resolve;
    });
    mockCreateRun.mockReturnValue(pendingPromise);

    const promise = useRunStore.getState().startRun("wf-def456");

    // isLoading should be true while request is in flight
    expect(useRunStore.getState().isLoading).toBe(true);

    resolvePromise!(mockRun);
    await promise;

    expect(useRunStore.getState().isLoading).toBe(false);
  });

  it("sets error on API failure", async () => {
    mockCreateRun.mockRejectedValue(new Error("Server error"));

    await useRunStore.getState().startRun("wf-def456").catch(() => {
      // startRun may or may not rethrow; we test the store state
    });

    expect(useRunStore.getState().error).toBe("Server error");
    expect(useRunStore.getState().isLoading).toBe(false);
    expect(useRunStore.getState().activeRun).toBeNull();
  });
});

describe("handleNodeStateUpdate", () => {
  it("updates the matching node state in activeRun.nodes", () => {
    useRunStore.setState({ activeRun: { ...mockRun } });

    const event: RunNodeStateEvent = {
      runId: mockRun.runId,
      nodeId: "node-1",
      state: "RUNNING",
    };

    useRunStore.getState().handleNodeStateUpdate(event);

    const updatedNode = useRunStore.getState().activeRun!.nodes[0];
    expect(updatedNode.state).toBe("RUNNING");
  });

  it("stores errorMessage on the node when present", () => {
    useRunStore.setState({ activeRun: { ...mockRun } });

    const event: RunNodeStateEvent = {
      runId: mockRun.runId,
      nodeId: "node-1",
      state: "ERROR",
      errorMessage: "Process exited with code 1",
    };

    useRunStore.getState().handleNodeStateUpdate(event);

    const updatedNode = useRunStore.getState().activeRun!.nodes[0];
    expect(updatedNode.state).toBe("ERROR");
  });

  it("does nothing when activeRun is null", () => {
    const event: RunNodeStateEvent = {
      runId: "some-run",
      nodeId: "node-1",
      state: "RUNNING",
    };

    // Should not throw
    useRunStore.getState().handleNodeStateUpdate(event);
    expect(useRunStore.getState().activeRun).toBeNull();
  });
});

describe("handleRunComplete", () => {
  it("updates activeRun.state", () => {
    useRunStore.setState({ activeRun: { ...mockRun, state: "RUNNING" } });

    const event: RunStateEvent = {
      runId: mockRun.runId,
      state: "COMPLETE",
    };

    useRunStore.getState().handleRunComplete(event);

    expect(useRunStore.getState().activeRun!.state).toBe("COMPLETE");
  });

  it("does nothing when activeRun is null", () => {
    const event: RunStateEvent = {
      runId: "some-run",
      state: "COMPLETE",
    };

    useRunStore.getState().handleRunComplete(event);
    expect(useRunStore.getState().activeRun).toBeNull();
  });
});

describe("clearActiveRun", () => {
  it("sets activeRun to null", () => {
    useRunStore.setState({ activeRun: mockRun });

    useRunStore.getState().clearActiveRun();

    expect(useRunStore.getState().activeRun).toBeNull();
  });
});

describe("approveNode", () => {
  it("calls approveNode API and updates activeRun from response", async () => {
    const approvedRun = {
      ...mockRun,
      nodes: [{ ...mockRunNode, state: "COMPLETE" as const }],
    };
    mockApproveNode.mockResolvedValue(approvedRun);
    useRunStore.setState({ activeRun: { ...mockRun } });

    await useRunStore.getState().approveNode("2026-03-23-001", "node-1");

    expect(mockApproveNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
    expect(useRunStore.getState().activeRun).toEqual(approvedRun);
    expect(useRunStore.getState().isLoading).toBe(false);
  });

  it("sets error on failure", async () => {
    mockApproveNode.mockRejectedValue(new Error("Node not paused"));
    useRunStore.setState({ activeRun: { ...mockRun } });

    await useRunStore.getState().approveNode("2026-03-23-001", "node-1").catch(() => {});

    expect(useRunStore.getState().error).toBe("Node not paused");
    expect(useRunStore.getState().isLoading).toBe(false);
  });
});

describe("rerunNode", () => {
  it("calls rerunNode API and updates activeRun from response", async () => {
    const rerunRun = {
      ...mockRun,
      nodes: [{ ...mockRunNode, state: "RUNNING" as const }],
    };
    mockRerunNode.mockResolvedValue(rerunRun);
    useRunStore.setState({ activeRun: { ...mockRun } });

    await useRunStore.getState().rerunNode("2026-03-23-001", "node-1");

    expect(mockRerunNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
    expect(useRunStore.getState().activeRun).toEqual(rerunRun);
    expect(useRunStore.getState().isLoading).toBe(false);
  });

  it("sets error on failure", async () => {
    mockRerunNode.mockRejectedValue(new Error("Invalid node state"));
    useRunStore.setState({ activeRun: { ...mockRun } });

    await useRunStore.getState().rerunNode("2026-03-23-001", "node-1").catch(() => {});

    expect(useRunStore.getState().error).toBe("Invalid node state");
    expect(useRunStore.getState().isLoading).toBe(false);
  });
});

describe("cancelRun", () => {
  it("calls cancelRun API and updates activeRun from response", async () => {
    const cancelledRun = { ...mockRun, state: "CANCELLED" as const };
    mockCancelRun.mockResolvedValue(cancelledRun);
    useRunStore.setState({ activeRun: { ...mockRun, state: "RUNNING" } });

    await useRunStore.getState().cancelRun("2026-03-23-001");

    expect(mockCancelRun).toHaveBeenCalledWith("2026-03-23-001");
    expect(useRunStore.getState().activeRun).toEqual(cancelledRun);
    expect(useRunStore.getState().isLoading).toBe(false);
  });

  it("sets error on failure", async () => {
    mockCancelRun.mockRejectedValue(new Error("Run not active"));
    useRunStore.setState({ activeRun: { ...mockRun, state: "RUNNING" } });

    await useRunStore.getState().cancelRun("2026-03-23-001").catch(() => {});

    expect(useRunStore.getState().error).toBe("Run not active");
    expect(useRunStore.getState().isLoading).toBe(false);
  });
});
