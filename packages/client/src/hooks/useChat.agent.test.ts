/**
 * Tests for agent activity tracking in useActivity hook.
 * Migrated from useChat after activity tracking was extracted into a separate hook.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";

vi.mock("../lib/chat-api", () => ({
  sendChatMessage: vi.fn(),
  sendFollowUpPrompt: vi.fn().mockResolvedValue({ sent: true }),
}));

import { useActivity } from "./useActivity";
import type { AgentActivityEvent } from "@o-team/shared";

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

function dispatchAgentActivity(event: AgentActivityEvent): void {
  window.dispatchEvent(new CustomEvent("agent:activity", { detail: event }));
}

describe("useActivity — agent activity tracking", () => {
  it("initializes with empty activeAgents", () => {
    const { result } = renderHook(() => useActivity("run-1", "node-1"));
    expect(result.current.activeAgents).toEqual([]);
  });

  it("adds agent to activeAgents on running event", () => {
    const { result } = renderHook(() => useActivity("run-1", "node-1"));

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "backend-engineer",
        agentType: "Backend Engineer",
        description: "Reading files",
        status: "running",
        lastTool: "Read",
        tokenCount: 5000,
      });
    });

    expect(result.current.activeAgents).toHaveLength(1);
    expect(result.current.activeAgents[0].taskId).toBe("task-1");
    expect(result.current.activeAgents[0].agentName).toBe("backend-engineer");
    expect(result.current.activeAgents[0].agentType).toBe("Backend Engineer");
    expect(result.current.activeAgents[0].description).toBe("Reading files");
    expect(result.current.activeAgents[0].lastTool).toBe("Read");
    expect(result.current.activeAgents[0].tokenCount).toBe(5000);
    expect(result.current.activeAgents[0].status).toBe("running");
  });

  it("updates existing agent in place on subsequent progress events", () => {
    const { result } = renderHook(() => useActivity("run-1", "node-1"));

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "backend-engineer",
        agentType: "Backend Engineer",
        description: "Reading files",
        status: "running",
        lastTool: "Read",
      });
    });

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "backend-engineer",
        agentType: "Backend Engineer",
        description: "Writing implementation",
        status: "running",
        lastTool: "Edit",
        tokenCount: 8000,
      });
    });

    // Still one agent, but updated
    expect(result.current.activeAgents).toHaveLength(1);
    expect(result.current.activeAgents[0].description).toBe("Writing implementation");
    expect(result.current.activeAgents[0].lastTool).toBe("Edit");
    expect(result.current.activeAgents[0].tokenCount).toBe(8000);
  });

  it("removes agent on completed event", () => {
    const { result } = renderHook(() => useActivity("run-1", "node-1"));

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "backend-engineer",
        agentType: "Backend Engineer",
        description: "Done",
        status: "running",
      });
    });

    expect(result.current.activeAgents).toHaveLength(1);

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "backend-engineer",
        agentType: "Backend Engineer",
        description: "Task completed",
        status: "completed",
      });
    });

    expect(result.current.activeAgents).toHaveLength(0);
  });

  it("ignores agent:activity events for different nodeId", () => {
    const { result } = renderHook(() => useActivity("run-1", "node-1"));

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-OTHER",
        taskId: "task-1",
        agentName: "some-agent",
        agentType: "general-purpose",
        description: "Working",
        status: "running",
      });
    });

    expect(result.current.activeAgents).toEqual([]);
  });

  it("handles multiple agents simultaneously", () => {
    const { result } = renderHook(() => useActivity("run-1", "node-1"));

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "agent-a",
        agentType: "Backend Engineer",
        description: "Working on backend",
        status: "running",
      });
    });

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-2",
        agentName: "agent-b",
        agentType: "Frontend Engineer",
        description: "Working on frontend",
        status: "running",
      });
    });

    expect(result.current.activeAgents).toHaveLength(2);
    expect(result.current.activeAgents[0].agentName).toBe("agent-a");
    expect(result.current.activeAgents[1].agentName).toBe("agent-b");
  });

  it("clears activeAgents when nodeId changes", () => {
    const { result, rerender } = renderHook(
      ({ nodeId }: { nodeId: string | null }) => useActivity("run-1", nodeId),
      { initialProps: { nodeId: "node-1" as string | null } }
    );

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "backend-engineer",
        agentType: "Backend Engineer",
        description: "Working",
        status: "running",
      });
    });

    expect(result.current.activeAgents).toHaveLength(1);

    // Change nodeId
    rerender({ nodeId: "node-2" });

    expect(result.current.activeAgents).toHaveLength(0);
  });

  it("does not listen for agent:activity when runId is null", () => {
    const { result } = renderHook(() => useActivity(null, "node-1"));

    act(() => {
      dispatchAgentActivity({
        runId: "run-1",
        nodeId: "node-1",
        taskId: "task-1",
        agentName: "agent",
        agentType: "general-purpose",
        description: "Working",
        status: "running",
      });
    });

    // Hook not listening when runId is null
    expect(result.current.activeAgents).toEqual([]);
  });
});
