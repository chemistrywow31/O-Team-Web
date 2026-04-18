import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";

// vi.mock factories are hoisted -- cannot reference top-level variables.
// Define the mock socket inside the factory and re-import to access it.

vi.mock("../lib/socket-client", () => {
  const socket = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    connected: false,
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
  };
  return {
    socket,
    connectSocket: vi.fn(),
    disconnectSocket: vi.fn(),
  };
});

vi.mock("../stores/runStore", () => {
  const store = {
    getState: vi.fn(() => ({
      handleNodeStateUpdate: vi.fn(),
      handleRunComplete: vi.fn(),
      setActiveRun: vi.fn(),
    })),
    setState: vi.fn(),
    subscribe: vi.fn(),
    destroy: vi.fn(),
  };
  return { useRunStore: store };
});

vi.mock("../lib/runs-api", () => ({
  fetchRun: vi.fn(),
  fetchNodeLog: vi.fn(),
  createRun: vi.fn(),
  approveNode: vi.fn(),
  rerunNode: vi.fn(),
  cancelRun: vi.fn(),
}));

import { socket, connectSocket } from "../lib/socket-client";
import { useRunStore } from "../stores/runStore";
import { useRunSocket } from "../hooks/useRunSocket";
import { fetchRun, fetchNodeLog } from "../lib/runs-api";

const mockConnectSocket = vi.mocked(connectSocket);
const mockGetState = vi.mocked(useRunStore.getState);
const mockFetchRun = vi.mocked(fetchRun);
const mockFetchNodeLog = vi.mocked(fetchNodeLog);

// Access the mock socket for assertions
const mockSocket = vi.mocked(socket);

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(mockSocket, "connected", { value: false, writable: true, configurable: true });
  mockGetState.mockReturnValue({
    handleNodeStateUpdate: vi.fn(),
    handleRunComplete: vi.fn(),
    setActiveRun: vi.fn(),
  } as unknown as ReturnType<typeof useRunStore.getState>);
});

afterEach(() => {
  cleanup();
});

describe("useRunSocket", () => {
  it("joins run:{runId} room on mount", () => {
    renderHook(() => useRunSocket("run-123", null));

    expect(mockConnectSocket).toHaveBeenCalled();
    expect(mockSocket.emit).toHaveBeenCalledWith("join", { room: "run:run-123" });
  });

  it("does nothing when runId is null", () => {
    renderHook(() => useRunSocket(null, null));

    expect(mockConnectSocket).not.toHaveBeenCalled();
    expect(mockSocket.emit).not.toHaveBeenCalled();
    expect(mockSocket.on).not.toHaveBeenCalled();
  });

  it("wires run:node:state event to handleNodeStateUpdate", () => {
    renderHook(() => useRunSocket("run-123", null));

    // Find the 'run:node:state' listener
    const nodeStateCalls = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "run:node:state"
    );
    expect(nodeStateCalls.length).toBe(1);

    // Call the listener and verify it delegates to store
    const mockHandler = vi.fn();
    mockGetState.mockReturnValue({
      handleNodeStateUpdate: mockHandler,
      handleRunComplete: vi.fn(),
    } as unknown as ReturnType<typeof useRunStore.getState>);

    const listener = nodeStateCalls[0][1] as (event: unknown) => void;
    const event = { runId: "run-123", nodeId: "node-1", state: "RUNNING" };
    listener(event);

    expect(mockHandler).toHaveBeenCalledWith(event);
  });

  it("wires run:state event to handleRunComplete", () => {
    renderHook(() => useRunSocket("run-123", null));

    const runStateCalls = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "run:state"
    );
    expect(runStateCalls.length).toBe(1);

    const mockHandler = vi.fn();
    mockGetState.mockReturnValue({
      handleNodeStateUpdate: vi.fn(),
      handleRunComplete: mockHandler,
    } as unknown as ReturnType<typeof useRunStore.getState>);

    const listener = runStateCalls[0][1] as (event: unknown) => void;
    const event = { runId: "run-123", state: "COMPLETE" };
    listener(event);

    expect(mockHandler).toHaveBeenCalledWith(event);
  });

  it("cleans up (leave rooms, off events) on unmount", () => {
    const { unmount } = renderHook(() => useRunSocket("run-123", null));

    unmount();

    expect(mockSocket.emit).toHaveBeenCalledWith("leave", { room: "run:run-123" });
    expect(mockSocket.off).toHaveBeenCalledWith("run:node:state", expect.any(Function));
    expect(mockSocket.off).toHaveBeenCalledWith("run:state", expect.any(Function));
  });

  it("joins run:{runId}:node:{nodeId} room for selected node", () => {
    renderHook(() => useRunSocket("run-123", "node-1"));

    expect(mockSocket.emit).toHaveBeenCalledWith("join", {
      room: "run:run-123:node:node-1",
    });
  });

  it("leaves old node room and joins new one on selectedNodeId change", () => {
    const { rerender } = renderHook(
      ({ runId, nodeId }) => useRunSocket(runId, nodeId),
      { initialProps: { runId: "run-123", nodeId: "node-1" as string | null } }
    );

    // Clear previous calls
    mockSocket.emit.mockClear();

    rerender({ runId: "run-123", nodeId: "node-2" });

    // Should leave old node room and join new one
    expect(mockSocket.emit).toHaveBeenCalledWith("leave", {
      room: "run:run-123:node:node-1",
    });
    expect(mockSocket.emit).toHaveBeenCalledWith("join", {
      room: "run:run-123:node:node-2",
    });
  });

  it("leaves node room on unmount", () => {
    const { unmount } = renderHook(() => useRunSocket("run-123", "node-1"));

    mockSocket.emit.mockClear();
    unmount();

    expect(mockSocket.emit).toHaveBeenCalledWith("leave", {
      room: "run:run-123:node:node-1",
    });
  });
});

describe("useRunSocket reconnection", () => {
  it("re-emits join for active run room on socket reconnect", async () => {
    renderHook(() => useRunSocket("run-123", null));

    // Find the "connect" listener registered in the reconnect effect
    const connectCalls = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "connect"
    );
    expect(connectCalls.length).toBeGreaterThanOrEqual(1);

    // Set up fetchRun mock to return a run
    mockFetchRun.mockResolvedValue({
      _id: "abc",
      runId: "run-123",
      workflowId: "wf-1",
      workflowSnapshot: {} as unknown as import("@o-team/shared").Workflow,
      taskName: "task-test",
      state: "PAUSED",
      workspaceRoot: "/tmp",
      nodes: [],
      currentNodeIndex: 0,
      startedAt: null,
      finishedAt: null,
      createdAt: new Date(),
    });

    // Simulate reconnect by calling the connect listener
    const reconnectListener = connectCalls[connectCalls.length - 1][1] as () => void;
    reconnectListener();

    // Should re-join the run room
    expect(mockSocket.emit).toHaveBeenCalledWith("join", { room: "run:run-123" });
  });

  it("re-fetches run state via fetchRun on reconnect and updates runStore", async () => {
    const mockSetActiveRun = vi.fn();
    const mockNodeStateUpdate = vi.fn();
    const mockRunComplete = vi.fn();
    mockGetState.mockReturnValue({
      handleNodeStateUpdate: mockNodeStateUpdate,
      handleRunComplete: mockRunComplete,
      setActiveRun: mockSetActiveRun,
    } as unknown as ReturnType<typeof useRunStore.getState>);

    renderHook(() => useRunSocket("run-123", null));

    const mockRun = {
      _id: "abc",
      runId: "run-123",
      workflowId: "wf-1",
      workflowSnapshot: {} as unknown as import("@o-team/shared").Workflow,
      taskName: "task-test",
      state: "PAUSED" as const,
      workspaceRoot: "/tmp",
      nodes: [
        {
          id: "node-1",
          teamId: "t1",
          teamSlug: "team-a",
          label: "Node 1",
          state: "ERROR" as const,
          autoProceed: false,
          command: "echo hi",
          workingDir: "/tmp",
          timeoutSeconds: 300,
          log: { rawLogPath: "", cleanLogPath: "", exitCode: 1, startedAt: null, finishedAt: null },
          costUsd: 0,
          durationMs: 0,
        },
      ],
      currentNodeIndex: 0,
      startedAt: null,
      finishedAt: null,
      createdAt: new Date(),
    };
    mockFetchRun.mockResolvedValue(mockRun);

    // Find and call the "connect" handler
    const connectCalls = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "connect"
    );
    const reconnectListener = connectCalls[connectCalls.length - 1][1] as () => void;
    reconnectListener();

    // Wait for fetchRun promise to resolve
    await vi.waitFor(() => {
      expect(mockFetchRun).toHaveBeenCalledWith("run-123");
    });

    await vi.waitFor(() => {
      expect(mockSetActiveRun).toHaveBeenCalledWith(mockRun);
    });
  });

  it("handles catchup:required event by calling fetchNodeLog with offset", async () => {
    renderHook(() => useRunSocket("run-123", null));

    mockFetchNodeLog.mockResolvedValue({
      content: "missed output data",
      totalBytes: 2048,
      offset: 1024,
    });

    // Listen for CustomEvent dispatched to window
    const catchupPromise = new Promise<CustomEvent>((resolve) => {
      window.addEventListener("pty:catchup", ((e: CustomEvent) => {
        resolve(e);
      }) as EventListener, { once: true });
    });

    // Find the catchup:required listener
    const catchupCalls = mockSocket.on.mock.calls.filter(
      (call) => call[0] === "catchup:required"
    );
    expect(catchupCalls.length).toBe(1);

    const catchupListener = catchupCalls[0][1] as (event: { nodeId: string; logOffset: number }) => void;
    catchupListener({ nodeId: "node-1", logOffset: 1024 });

    await vi.waitFor(() => {
      expect(mockFetchNodeLog).toHaveBeenCalledWith("run-123", "node-1", "raw", 1024, 10_000_000);
    });

    const event = await catchupPromise;
    expect(event.detail).toEqual({
      nodeId: "node-1",
      content: "missed output data",
    });
  });

  it("cleans up reconnect listeners on unmount", () => {
    const { unmount } = renderHook(() => useRunSocket("run-123", null));

    unmount();

    expect(mockSocket.off).toHaveBeenCalledWith("connect", expect.any(Function));
    expect(mockSocket.off).toHaveBeenCalledWith("catchup:required", expect.any(Function));
  });
});
