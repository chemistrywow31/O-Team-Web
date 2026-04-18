/**
 * Tests for useDashboardSocket hook.
 * Verifies room join/leave lifecycle, event handling, and cleanup.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";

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
      updateDashboardRun: vi.fn(),
      removeDashboardRun: vi.fn(),
    })),
    setState: vi.fn(),
    subscribe: vi.fn(),
    destroy: vi.fn(),
  };
  return { useRunStore: store };
});

vi.mock("../stores/uiStore", () => {
  const store = {
    getState: vi.fn(() => ({
      setNodeActivity: vi.fn(),
    })),
    setState: vi.fn(),
    subscribe: vi.fn(),
    destroy: vi.fn(),
  };
  return { useUIStore: store };
});

import { socket, connectSocket } from "../lib/socket-client";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";
import { useDashboardSocket } from "../hooks/useDashboardSocket";

const mockConnectSocket = vi.mocked(connectSocket);
const mockSocket = vi.mocked(socket);
const mockRunStoreGetState = vi.mocked(useRunStore.getState);
const mockUIStoreGetState = vi.mocked(useUIStore.getState);

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(mockSocket, "connected", {
    value: false,
    writable: true,
    configurable: true,
  });
  mockRunStoreGetState.mockReturnValue({
    updateDashboardRun: vi.fn(),
    removeDashboardRun: vi.fn(),
  } as unknown as ReturnType<typeof useRunStore.getState>);
  mockUIStoreGetState.mockReturnValue({
    setNodeActivity: vi.fn(),
  } as unknown as ReturnType<typeof useUIStore.getState>);
});

afterEach(() => {
  cleanup();
});

describe("useDashboardSocket", () => {
  it("does nothing when runIds is empty", () => {
    renderHook(() => useDashboardSocket([]));

    expect(mockConnectSocket).not.toHaveBeenCalled();
    expect(mockSocket.emit).not.toHaveBeenCalled();
    expect(mockSocket.on).not.toHaveBeenCalled();
  });

  it("connects socket and joins all run rooms on mount", () => {
    renderHook(() => useDashboardSocket(["run-1", "run-2"]));

    expect(mockConnectSocket).toHaveBeenCalled();
    expect(mockSocket.emit).toHaveBeenCalledWith("join", { room: "run:run-1" });
    expect(mockSocket.emit).toHaveBeenCalledWith("join", { room: "run:run-2" });
  });

  it("leaves all run rooms on unmount", () => {
    const { unmount } = renderHook(() => useDashboardSocket(["run-1", "run-2"]));

    mockSocket.emit.mockClear();
    unmount();

    expect(mockSocket.emit).toHaveBeenCalledWith("leave", { room: "run:run-1" });
    expect(mockSocket.emit).toHaveBeenCalledWith("leave", { room: "run:run-2" });
  });

  it("registers run:node:state, run:state, and run:node:activity event listeners", () => {
    renderHook(() => useDashboardSocket(["run-1"]));

    const eventNames = mockSocket.on.mock.calls.map((call) => call[0]);
    expect(eventNames).toContain("run:node:state");
    expect(eventNames).toContain("run:state");
    expect(eventNames).toContain("run:node:activity");
  });

  it("removes all event listeners on unmount", () => {
    const { unmount } = renderHook(() => useDashboardSocket(["run-1"]));

    unmount();

    const offEventNames = mockSocket.off.mock.calls.map((call) => call[0]);
    expect(offEventNames).toContain("run:node:state");
    expect(offEventNames).toContain("run:state");
    expect(offEventNames).toContain("run:node:activity");
  });

  it("calls removeDashboardRun when run:state event has terminal state COMPLETE", () => {
    const mockRemoveDashboardRun = vi.fn();
    mockRunStoreGetState.mockReturnValue({
      updateDashboardRun: vi.fn(),
      removeDashboardRun: mockRemoveDashboardRun,
    } as unknown as ReturnType<typeof useRunStore.getState>);

    renderHook(() => useDashboardSocket(["run-1"]));

    const runStateListener = mockSocket.on.mock.calls.find(
      (call) => call[0] === "run:state"
    )![1] as (event: { runId: string; state: string }) => void;

    runStateListener({ runId: "run-1", state: "COMPLETE" });

    expect(mockRemoveDashboardRun).toHaveBeenCalledWith("run-1");
  });

  it("calls removeDashboardRun when run:state event has terminal state ERROR", () => {
    const mockRemoveDashboardRun = vi.fn();
    mockRunStoreGetState.mockReturnValue({
      updateDashboardRun: vi.fn(),
      removeDashboardRun: mockRemoveDashboardRun,
    } as unknown as ReturnType<typeof useRunStore.getState>);

    renderHook(() => useDashboardSocket(["run-1"]));

    const runStateListener = mockSocket.on.mock.calls.find(
      (call) => call[0] === "run:state"
    )![1] as (event: { runId: string; state: string }) => void;

    runStateListener({ runId: "run-1", state: "ERROR" });

    expect(mockRemoveDashboardRun).toHaveBeenCalledWith("run-1");
  });

  it("calls removeDashboardRun when run:state event has terminal state CANCELLED", () => {
    const mockRemoveDashboardRun = vi.fn();
    mockRunStoreGetState.mockReturnValue({
      updateDashboardRun: vi.fn(),
      removeDashboardRun: mockRemoveDashboardRun,
    } as unknown as ReturnType<typeof useRunStore.getState>);

    renderHook(() => useDashboardSocket(["run-1"]));

    const runStateListener = mockSocket.on.mock.calls.find(
      (call) => call[0] === "run:state"
    )![1] as (event: { runId: string; state: string }) => void;

    runStateListener({ runId: "run-1", state: "CANCELLED" });

    expect(mockRemoveDashboardRun).toHaveBeenCalledWith("run-1");
  });

  it("calls setNodeActivity when run:node:activity event fires", () => {
    const mockSetNodeActivity = vi.fn();
    mockUIStoreGetState.mockReturnValue({
      setNodeActivity: mockSetNodeActivity,
    } as unknown as ReturnType<typeof useUIStore.getState>);

    renderHook(() => useDashboardSocket(["run-1"]));

    const activityListener = mockSocket.on.mock.calls.find(
      (call) => call[0] === "run:node:activity"
    )![1] as (event: { nodeId: string; toolName: string }) => void;

    activityListener({ nodeId: "node-1", toolName: "Read" });

    expect(mockSetNodeActivity).toHaveBeenCalledWith("node-1", "Read");
  });

  it("re-subscribes when runIds list changes", () => {
    const { rerender } = renderHook(
      ({ ids }) => useDashboardSocket(ids),
      { initialProps: { ids: ["run-1"] } }
    );

    mockSocket.emit.mockClear();
    mockSocket.on.mockClear();

    rerender({ ids: ["run-1", "run-2"] });

    // Should leave old rooms and join new set
    expect(mockSocket.emit).toHaveBeenCalledWith("leave", { room: "run:run-1" });
    expect(mockSocket.emit).toHaveBeenCalledWith("join", { room: "run:run-1" });
    expect(mockSocket.emit).toHaveBeenCalledWith("join", { room: "run:run-2" });
  });
});
