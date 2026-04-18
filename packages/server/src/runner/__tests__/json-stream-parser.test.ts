import { describe, it, expect } from "vitest";
import { JsonStreamParser, isComplete } from "../json-stream-parser.js";
import type { ChatStreamMessage, ChatCompleteMessage } from "@o-team/shared";

const RUN_ID = "2026-03-24-001";
const NODE_ID = "node-1";

describe("JsonStreamParser.parseLine", () => {
  it("parses assistant text content into ChatStreamMessage", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [{ type: "text", text: "hello" }],
      },
    });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(result).toEqual({
      runId: RUN_ID,
      nodeId: NODE_ID,
      contentType: "text",
      text: "hello",
    } satisfies ChatStreamMessage);
  });

  it("parses assistant tool_use content into ChatStreamMessage", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [
          {
            type: "tool_use",
            name: "Read",
            input: { file_path: "/foo" },
          },
        ],
      },
    });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(result).toEqual({
      runId: RUN_ID,
      nodeId: NODE_ID,
      contentType: "tool_use",
      toolName: "Read",
      toolInput: { file_path: "/foo" },
    } satisfies ChatStreamMessage);
  });

  it("parses result type into ChatCompleteMessage", () => {
    const line = JSON.stringify({
      type: "result",
      subtype: "success",
      duration_ms: 1234,
      cost_usd: 0.05,
      is_error: false,
      num_turns: 3,
      result: "done",
      session_id: "abc123",
    });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(result).toEqual({
      runId: RUN_ID,
      nodeId: NODE_ID,
      result: "done",
      durationMs: 1234,
      costUsd: 0.05,
      isError: false,
      numTurns: 3,
    } satisfies ChatCompleteMessage);
  });

  it("filters out system/init events (returns null)", () => {
    const line = JSON.stringify({
      type: "system",
      subtype: "init",
      session_id: "abc",
    });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(result).toBeNull();
  });

  it("returns null for non-JSON strings (graceful)", () => {
    const result = JsonStreamParser.parseLine("this is not json", RUN_ID, NODE_ID);

    expect(result).toBeNull();
  });

  it("parses multiple content items into array of ChatStreamMessage", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: {
        content: [
          { type: "text", text: "part1" },
          { type: "tool_use", name: "Write", input: {} },
        ],
      },
    });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(Array.isArray(result)).toBe(true);
    const arr = result as ChatStreamMessage[];
    expect(arr).toHaveLength(2);
    expect(arr[0]).toEqual({
      runId: RUN_ID,
      nodeId: NODE_ID,
      contentType: "text",
      text: "part1",
    });
    expect(arr[1]).toEqual({
      runId: RUN_ID,
      nodeId: NODE_ID,
      contentType: "tool_use",
      toolName: "Write",
      toolInput: {},
    });
  });

  it("returns null for unknown types", () => {
    const line = JSON.stringify({ type: "unknown_type", data: {} });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(result).toBeNull();
  });

  it("returns null for assistant message with empty content array", () => {
    const line = JSON.stringify({
      type: "assistant",
      message: { content: [] },
    });

    const result = JsonStreamParser.parseLine(line, RUN_ID, NODE_ID);

    expect(result).toBeNull();
  });
});

describe("isComplete", () => {
  it("returns true for ChatCompleteMessage", () => {
    const msg: ChatCompleteMessage = {
      runId: RUN_ID,
      nodeId: NODE_ID,
      result: "done",
      durationMs: 100,
      costUsd: 0.01,
      isError: false,
      numTurns: 1,
    };

    expect(isComplete(msg)).toBe(true);
  });

  it("returns false for ChatStreamMessage", () => {
    const msg: ChatStreamMessage = {
      runId: RUN_ID,
      nodeId: NODE_ID,
      contentType: "text",
      text: "hello",
    };

    expect(isComplete(msg)).toBe(false);
  });

  it("returns false for null", () => {
    expect(isComplete(null)).toBe(false);
  });

  it("returns false for non-object", () => {
    expect(isComplete("string")).toBe(false);
  });
});
