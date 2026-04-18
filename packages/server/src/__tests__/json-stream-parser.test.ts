import { describe, it, expect } from "vitest";
import { JsonStreamParser } from "../runner/json-stream-parser.js";

describe("JsonStreamParser.parseAgentEvent", () => {
  const runId = "run-1";
  const nodeId = "node-1";

  it("returns null for non-JSON line", () => {
    expect(JsonStreamParser.parseAgentEvent("not json", runId, nodeId)).toBeNull();
  });

  it("returns null for unknown type", () => {
    const line = JSON.stringify({ type: "result", runId });
    expect(JsonStreamParser.parseAgentEvent(line, runId, nodeId)).toBeNull();
  });

  it("returns null for assistant message without Agent tool_use", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [{ type: "text", text: "hello" }],
      },
    });
    expect(JsonStreamParser.parseAgentEvent(line, runId, nodeId)).toBeNull();
  });

  it("returns null for assistant message with no content array", () => {
    const line = JSON.stringify({ type: "assistant", message: {} });
    expect(JsonStreamParser.parseAgentEvent(line, runId, nodeId)).toBeNull();
  });

  it("parses agent_spawn from assistant Tool_use Agent entry", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [
          {
            type: "tool_use",
            id: "tu-abc123",
            name: "Agent",
            input: {
              name: "backend-engineer",
              description: "Implement API endpoint",
              subagent_type: "Backend Engineer",
              run_in_background: false,
            },
          },
        ],
      },
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.kind).toBe("agent_spawn");
    expect(result!.toolUseId).toBe("tu-abc123");
    expect(result!.agentName).toBe("backend-engineer");
    expect(result!.agentType).toBe("Backend Engineer");
    expect(result!.description).toBe("Implement API endpoint");
    expect(result!.taskId).toBe("");
  });

  it("uses description as agentName when name is missing", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [
          {
            type: "tool_use",
            id: "tu-xyz",
            name: "Agent",
            input: {
              description: "Explore the codebase",
              subagent_type: "Explore",
            },
          },
        ],
      },
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.agentName).toBe("Explore the codebase");
    expect(result!.agentType).toBe("Explore");
  });

  it("falls back to 'Agent' when name and description are missing", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [
          {
            type: "tool_use",
            id: "tu-minimal",
            name: "Agent",
            input: {},
          },
        ],
      },
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.agentName).toBe("Agent");
    expect(result!.agentType).toBe("general-purpose");
  });

  it("parses task_started system event", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "task_started",
      task_id: "task-999",
      tool_use_id: "tu-abc123",
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.kind).toBe("agent_spawn");
    expect(result!.taskId).toBe("task-999");
    expect(result!.toolUseId).toBe("tu-abc123");
    expect(result!.agentName).toBeUndefined();
  });

  it("parses task_progress system event with token count", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "task_progress",
      task_id: "task-999",
      tool_use_id: "tu-abc123",
      description: "Reading configuration file",
      last_tool_name: "Read",
      usage: "{'total_tokens': 22629, 'tool_uses': 5, 'duration_ms': 30000}",
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.kind).toBe("agent_progress");
    expect(result!.taskId).toBe("task-999");
    expect(result!.toolUseId).toBe("tu-abc123");
    expect(result!.description).toBe("Reading configuration file");
    expect(result!.lastTool).toBe("Read");
    expect(result!.tokenCount).toBe(22629);
  });

  it("parses task_progress with missing usage gracefully", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "task_progress",
      task_id: "task-999",
      description: "Working...",
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.tokenCount).toBeUndefined();
  });

  it("parses task_notification system event", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "task_notification",
      task_id: "task-999",
      status: "completed",
      summary: "Task completed successfully",
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result).not.toBeNull();
    expect(result!.kind).toBe("agent_complete");
    expect(result!.taskId).toBe("task-999");
    expect(result!.status).toBe("completed");
    expect(result!.description).toBe("Task completed successfully");
  });

  it("returns null for unknown system subtype", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "unknown_subtype",
      task_id: "task-1",
    });

    expect(JsonStreamParser.parseAgentEvent(line, runId, nodeId)).toBeNull();
  });

  it("handles usage string with double-quoted keys", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "task_progress",
      task_id: "task-1",
      description: "...",
      usage: '{"total_tokens": 5000, "tool_uses": 2}',
    });

    const result = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    expect(result!.tokenCount).toBe(5000);
  });
});
