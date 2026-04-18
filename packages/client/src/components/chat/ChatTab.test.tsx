import "../../__tests__/i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// Mock useChat hook
const mockSendMessage = vi.fn().mockResolvedValue(undefined);
const mockClearMessages = vi.fn();
const mockCancelCurrentPrompt = vi.fn().mockResolvedValue(undefined);
const mockEditLastMessage = vi.fn().mockResolvedValue(null);

const defaultChatReturn = {
  messages: [] as import("../../hooks/useChat").ChatMessage[],
  sendMessage: mockSendMessage,
  isComplete: false,
  isSending: false,
  isExecuting: false,
  clearMessages: mockClearMessages,
  cancelCurrentPrompt: mockCancelCurrentPrompt,
  editLastMessage: mockEditLastMessage,
  activeTools: [] as import("../../hooks/useChat").ActiveTool[],
  activeAgents: [] as import("../../hooks/useChat").ActiveAgent[],
};

vi.mock("../../hooks/useChat", () => ({
  useChat: vi.fn(() => ({ ...defaultChatReturn })),
}));

const defaultRunStoreState = {
  activeRun: {
    runId: "run-1",
    nodes: [
      {
        id: "node-1",
        state: "PAUSED_FOR_REVIEW",
        autoProceed: false,
        label: "Test Node",
      },
    ],
  },
  approveNode: vi.fn().mockResolvedValue(undefined),
};

vi.mock("../../stores/runStore", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const store = vi.fn((selector?: (s: any) => any) => {
    if (typeof selector === "function") return selector(defaultRunStoreState);
    return defaultRunStoreState;
  });
  (store as unknown as Record<string, unknown>).getState = vi.fn(() => defaultRunStoreState);
  (store as unknown as Record<string, unknown>).setState = vi.fn();
  (store as unknown as Record<string, unknown>).subscribe = vi.fn();
  (store as unknown as Record<string, unknown>).destroy = vi.fn();
  return { useRunStore: store };
});

import { useChat } from "../../hooks/useChat";
import { useRunStore } from "../../stores/runStore";
import { ChatTab } from "./ChatTab";

const mockUseChat = vi.mocked(useChat);

beforeEach(() => {
  vi.clearAllMocks();
  mockUseChat.mockReturnValue({ ...defaultChatReturn });
});

afterEach(() => {
  cleanup();
});

describe("ChatTab", () => {
  it("renders chat tab container", () => {
    render(<ChatTab runId="run-1" nodeId="node-1" />);

    expect(screen.getByTestId("chat-tab")).toBeDefined();
  });

  it("shows input bar when node is PAUSED_FOR_REVIEW and not autoProceed", () => {
    render(<ChatTab runId="run-1" nodeId="node-1" />);

    expect(screen.getByTestId("chat-input")).toBeDefined();
  });

  it("does not render approve button in chat (handled by NodeActions)", () => {
    mockUseChat.mockReturnValue({
      ...defaultChatReturn,
      messages: [
        { id: "m1", role: "assistant", contentType: "text", content: "Done", timestamp: new Date() },
      ],
      isComplete: true,
    });

    render(<ChatTab runId="run-1" nodeId="node-1" />);

    expect(screen.queryByTestId("chat-approve-btn")).toBeNull();
  });

  it("disables ChatInput when isSending is true", () => {
    mockUseChat.mockReturnValue({
      ...defaultChatReturn,
      isSending: true,
    });

    render(<ChatTab runId="run-1" nodeId="node-1" />);

    const input = screen.getByTestId("chat-input") as HTMLTextAreaElement;
    expect(input.disabled).toBe(true);
  });

  it("enables ChatInput when not sending", () => {
    render(<ChatTab runId="run-1" nodeId="node-1" />);

    const input = screen.getByTestId("chat-input") as HTMLTextAreaElement;
    expect(input.disabled).toBe(false);
  });

  it("renders message bubbles when messages exist", () => {
    mockUseChat.mockReturnValue({
      ...defaultChatReturn,
      messages: [
        { id: "m1", role: "user", contentType: "text", content: "Hello", timestamp: new Date() },
        { id: "m2", role: "assistant", contentType: "text", content: "Hi there", timestamp: new Date(), streaming: true },
      ],
    });

    render(<ChatTab runId="run-1" nodeId="node-1" />);

    const bubbles = screen.getAllByTestId("chat-bubble");
    expect(bubbles).toHaveLength(2);
    expect(bubbles[0].getAttribute("data-role")).toBe("user");
    expect(bubbles[1].getAttribute("data-role")).toBe("assistant");
  });

  it("shows welcome message when paused with no messages (initial input)", () => {
    render(<ChatTab runId="run-1" nodeId="node-1" />);

    expect(screen.getByText("Enter your task requirements below to start execution")).toBeDefined();
  });

  it("passes runId and nodeId to useChat", () => {
    render(<ChatTab runId="run-42" nodeId="node-7" />);

    expect(mockUseChat).toHaveBeenCalledWith("run-42", "node-7");
  });

  it("shows stop button when isExecuting is true", () => {
    mockUseChat.mockReturnValue({
      ...defaultChatReturn,
      isExecuting: true,
    });

    render(<ChatTab runId="run-1" nodeId="node-1" />);

    expect(screen.getByTestId("chat-stop-btn")).toBeDefined();
  });

  it("does not show stop button when isExecuting is false", () => {
    render(<ChatTab runId="run-1" nodeId="node-1" />);

    expect(screen.queryByTestId("chat-stop-btn")).toBeNull();
  });

  it("clicking stop button calls cancelCurrentPrompt", async () => {
    const { userEvent } = await import("@testing-library/user-event");
    mockUseChat.mockReturnValue({
      ...defaultChatReturn,
      isExecuting: true,
    });

    render(<ChatTab runId="run-1" nodeId="node-1" />);

    const stopBtn = screen.getByTestId("chat-stop-btn");
    stopBtn.click();

    expect(mockCancelCurrentPrompt).toHaveBeenCalled();
  });
});
