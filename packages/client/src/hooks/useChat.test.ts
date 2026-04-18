import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";

vi.mock("../lib/chat-api", () => ({
  sendChatMessage: vi.fn(),
  sendFollowUpPrompt: vi.fn(),
  cancelPrompt: vi.fn(),
}));

import { sendFollowUpPrompt, cancelPrompt } from "../lib/chat-api";
import { useChat } from "./useChat";

const mockSendFollowUpPrompt = vi.mocked(sendFollowUpPrompt);
const mockCancelPrompt = vi.mocked(cancelPrompt);

beforeEach(() => {
  vi.clearAllMocks();
  mockSendFollowUpPrompt.mockResolvedValue({ sent: true });
  mockCancelPrompt.mockResolvedValue({ cancelled: true });
});

afterEach(() => {
  cleanup();
});

describe("useChat", () => {
  it("initializes with empty messages and not complete", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    expect(result.current.messages).toEqual([]);
    expect(result.current.isComplete).toBe(false);
    expect(result.current.isSending).toBe(false);
  });

  it("sendMessage adds user message optimistically", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    await act(async () => {
      await result.current.sendMessage("Hello agent");
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].role).toBe("user");
    expect(result.current.messages[0].contentType).toBe("text");
    expect(result.current.messages[0].content).toBe("Hello agent");
    expect(result.current.messages[0].id).toBeDefined();
  });

  it("sendMessage calls sendFollowUpPrompt API", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    await act(async () => {
      await result.current.sendMessage("Hello agent");
    });

    expect(mockSendFollowUpPrompt).toHaveBeenCalledWith("run-1", "node-1", "Hello agent");
  });

  it("isSending transitions correctly during send", async () => {
    let resolvePromise: (value: { sent: true }) => void;
    mockSendFollowUpPrompt.mockReturnValue(
      new Promise((resolve) => {
        resolvePromise = resolve;
      })
    );

    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // Start sending - use a non-awaited act for the pending state
    let sendPromise: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage("Hello");
    });

    // isSending should be true while waiting
    expect(result.current.isSending).toBe(true);

    // Resolve and complete
    await act(async () => {
      resolvePromise!({ sent: true });
      await sendPromise!;
    });

    expect(result.current.isSending).toBe(false);
  });

  it("clearMessages resets state", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(result.current.messages).toHaveLength(1);

    act(() => {
      result.current.clearMessages();
    });

    expect(result.current.messages).toEqual([]);
    expect(result.current.isComplete).toBe(false);
  });

  it("does not send when runId is null", async () => {
    const { result } = renderHook(() => useChat(null, "node-1"));

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(mockSendFollowUpPrompt).not.toHaveBeenCalled();
    expect(result.current.messages).toEqual([]);
  });

  it("does not send when nodeId is null", async () => {
    const { result } = renderHook(() => useChat("run-1", null));

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(mockSendFollowUpPrompt).not.toHaveBeenCalled();
  });

  it("handles chat:message text event creating assistant message", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Hello from AI" },
        })
      );
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].role).toBe("assistant");
    expect(result.current.messages[0].contentType).toBe("text");
    expect(result.current.messages[0].content).toBe("Hello from AI");
    expect(result.current.messages[0].streaming).toBe(true);
  });

  it("appends to existing streaming assistant text message", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Hello " },
        })
      );
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "world" },
        })
      );
    });

    // Should still be one message with combined content
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].content).toBe("Hello world");
  });

  it("handles chat:message tool_use event tracking in activeTools (not messages)", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: {
            runId: "run-1",
            nodeId: "node-1",
            contentType: "tool_use",
            toolName: "Read",
            toolInput: { file_path: "/src/index.ts" },
          },
        })
      );
    });

    // tool_use does NOT add to messages (activity tracked by useActivity hook)
    expect(result.current.messages).toHaveLength(0);
  });

  it("tool_use event marks previous streaming message as non-streaming", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // Start streaming text
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Let me read..." },
        })
      );
    });
    expect(result.current.messages[0].streaming).toBe(true);

    // Tool use arrives
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "tool_use", toolName: "Read" },
        })
      );
    });

    // Previous text message should no longer be streaming
    expect(result.current.messages[0].streaming).toBe(false);
    // tool_use NOT in messages (activity tracked by useActivity hook)
    expect(result.current.messages).toHaveLength(1);
  });

  it("ignores chat:message events for different nodeId", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-OTHER", contentType: "text", text: "Wrong node" },
        })
      );
    });

    expect(result.current.messages).toEqual([]);
  });

  it("handles chat:complete event setting isComplete", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    expect(result.current.isComplete).toBe(false);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:complete", {
          detail: {
            runId: "run-1",
            nodeId: "node-1",
            result: "success",
            durationMs: 5000,
            costUsd: 0.05,
            isError: false,
            numTurns: 3,
          },
        })
      );
    });

    expect(result.current.isComplete).toBe(true);
    // Should add a system completion message
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].role).toBe("system");
    expect(result.current.messages[0].contentType).toBe("complete");
    expect(result.current.messages[0].durationMs).toBe(5000);
  });

  it("chat:complete marks streaming messages as non-streaming", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // Start streaming text
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Working..." },
        })
      );
    });
    expect(result.current.messages[0].streaming).toBe(true);

    // Complete event
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:complete", {
          detail: {
            runId: "run-1",
            nodeId: "node-1",
            result: "done",
            durationMs: 3000,
            costUsd: 0.02,
            isError: false,
            numTurns: 1,
          },
        })
      );
    });

    // Streaming message should be finalized
    expect(result.current.messages[0].streaming).toBe(false);
    // Plus the completion message
    expect(result.current.messages).toHaveLength(2);
  });

  it("ignores chat:complete events for different nodeId", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:complete", {
          detail: {
            runId: "run-1",
            nodeId: "node-OTHER",
            result: "done",
            durationMs: 1000,
            costUsd: 0.01,
            isError: false,
            numTurns: 1,
          },
        })
      );
    });

    expect(result.current.isComplete).toBe(false);
  });

  it("creates new assistant bubble after user sends a follow-up", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // First assistant output
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "First response" },
        })
      );
    });

    // User sends a message
    await act(async () => {
      await result.current.sendMessage("My question");
    });

    // Second assistant output should create a new bubble
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Second response" },
        })
      );
    });

    // Should have: assistant(first), user(question), assistant(second)
    expect(result.current.messages).toHaveLength(3);
    expect(result.current.messages[0].role).toBe("assistant");
    expect(result.current.messages[0].content).toBe("First response");
    expect(result.current.messages[1].role).toBe("user");
    expect(result.current.messages[2].role).toBe("assistant");
    expect(result.current.messages[2].content).toBe("Second response");
  });

  it("handles sendFollowUpPrompt failure gracefully", async () => {
    mockSendFollowUpPrompt.mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useChat("run-1", "node-1"));

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    // User message should still be in the list
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].role).toBe("user");
    expect(result.current.isSending).toBe(false);
  });

  it("isExecuting starts false", () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    expect(result.current.isExecuting).toBe(false);
  });

  it("isExecuting becomes true when sendMessage is called and false when chat:complete arrives", async () => {
    let resolvePromise: (value: { sent: true }) => void;
    mockSendFollowUpPrompt.mockReturnValue(
      new Promise((resolve) => {
        resolvePromise = resolve;
      })
    );

    const { result } = renderHook(() => useChat("run-1", "node-1"));

    let sendPromise: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage("Hello");
    });

    // isExecuting should be true while prompt is running
    expect(result.current.isExecuting).toBe(true);

    // Resolve API call (prompt sent, now waiting for chat:complete)
    await act(async () => {
      resolvePromise!({ sent: true });
      await sendPromise!;
    });

    // Still executing until chat:complete arrives
    expect(result.current.isExecuting).toBe(true);

    // Simulate chat:complete
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:complete", {
          detail: {
            runId: "run-1",
            nodeId: "node-1",
            result: "done",
            durationMs: 1000,
            costUsd: 0.01,
            isError: false,
            numTurns: 1,
          },
        })
      );
    });

    expect(result.current.isExecuting).toBe(false);
  });

  it("cancelCurrentPrompt calls cancelPrompt API and marks last assistant message as interrupted", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // Add an assistant streaming message
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Partial..." },
        })
      );
    });

    await act(async () => {
      await result.current.cancelCurrentPrompt();
    });

    expect(mockCancelPrompt).toHaveBeenCalledWith("run-1", "node-1");
    // Last assistant message should be marked interrupted
    const lastMsg = result.current.messages[result.current.messages.length - 1];
    expect(lastMsg.role).toBe("assistant");
    expect(lastMsg.interrupted).toBe(true);
  });

  it("cancelCurrentPrompt does not throw when no messages exist", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    await act(async () => {
      await result.current.cancelCurrentPrompt();
    });

    expect(mockCancelPrompt).toHaveBeenCalledWith("run-1", "node-1");
  });

  it("editLastMessage cancels if executing, removes last user+assistant messages, returns user text", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // Add user message
    await act(async () => {
      await result.current.sendMessage("Fix the bug");
    });

    // Add assistant streaming message
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:message", {
          detail: { runId: "run-1", nodeId: "node-1", contentType: "text", text: "Working..." },
        })
      );
    });

    expect(result.current.messages).toHaveLength(2);

    let editText: string | null = null;
    await act(async () => {
      editText = await result.current.editLastMessage();
    });

    expect(editText).toBe("Fix the bug");
    // User message and assistant messages removed
    expect(result.current.messages).toHaveLength(0);
  });

  it("editLastMessage returns null when no user message exists", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    let editText: string | null = null;
    await act(async () => {
      editText = await result.current.editLastMessage();
    });

    expect(editText).toBeNull();
  });

  it("sendMessage resets isComplete for new response", async () => {
    const { result } = renderHook(() => useChat("run-1", "node-1"));

    // Complete first
    act(() => {
      window.dispatchEvent(
        new CustomEvent("chat:complete", {
          detail: {
            runId: "run-1",
            nodeId: "node-1",
            result: "done",
            durationMs: 1000,
            costUsd: 0.01,
            isError: false,
            numTurns: 1,
          },
        })
      );
    });
    expect(result.current.isComplete).toBe(true);

    // Send follow-up
    await act(async () => {
      await result.current.sendMessage("Follow-up");
    });

    expect(result.current.isComplete).toBe(false);
  });
});
