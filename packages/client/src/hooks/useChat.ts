import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ChatStreamMessage, ChatCompleteMessage } from "@o-team/shared";
import { sendFollowUpPrompt, cancelPrompt } from "../lib/chat-api";
import { toast } from "../lib/toast";

/** A single message in the chat conversation. */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  contentType: "text" | "tool_use" | "complete";
  content: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  timestamp: Date;
  streaming?: boolean;
  durationMs?: number;
  costUsd?: number;
  numTurns?: number;
  isError?: boolean;
  interrupted?: boolean;
  failed?: boolean;
}

/** Active tool indicator for the activity monitor. */
export interface ActiveTool {
  toolName: string;
  toolInput?: Record<string, unknown>;
  startedAt: Date;
}

/** Active subagent for the activity monitor. */
export interface ActiveAgent {
  taskId: string;
  agentName: string;
  agentType: string;
  description: string;
  lastTool?: string;
  tokenCount?: number;
  status: "running" | "completed";
}

/**
 * React hook managing chat state for structured JSON stream events.
 *
 * Listens for chat:message and chat:complete CustomEvents on window
 * (dispatched by useRunSocket from Socket.IO events).
 *
 * Messages persist across popup open/close (stored per nodeId in a ref cache).
 *
 * Activity tracking (activeTools/activeAgents) is handled by the separate
 * useActivity hook — this hook focuses on message state only.
 *
 * @param runId - Active run ID, or null
 * @param nodeId - Selected node ID, or null
 * @returns Chat state and actions
 */
export function useChat(
  runId: string | null,
  nodeId: string | null
): {
  messages: ChatMessage[];
  sendMessage: (text: string) => Promise<void>;
  isComplete: boolean;
  isSending: boolean;
  isExecuting: boolean;
  cancelCurrentPrompt: () => Promise<void>;
  editLastMessage: () => Promise<string | null>;
  clearMessages: () => void;
} {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);

  // Cache messages per nodeId so they persist across popup open/close
  const messageCache = useRef<Map<string, { messages: ChatMessage[]; isComplete: boolean }>>(new Map());

  // Restore cached messages when nodeId changes
  useEffect(() => {
    if (!nodeId) {
      setMessages([]);
      setIsComplete(false);
      return;
    }
    const cached = messageCache.current.get(nodeId);
    if (cached) {
      setMessages(cached.messages);
      setIsComplete(cached.isComplete);
    } else {
      setMessages([]);
      setIsComplete(false);
    }
  }, [nodeId]);

  // Save to cache whenever messages change
  useEffect(() => {
    if (nodeId && messages.length > 0) {
      messageCache.current.set(nodeId, { messages, isComplete });
    }
  }, [nodeId, messages, isComplete]);

  // Listen for chat:message events from Socket.IO (via useRunSocket CustomEvent dispatch)
  useEffect(() => {
    if (!runId || !nodeId) return;

    const handleChatMessage = (e: Event): void => {
      const detail = (e as CustomEvent<ChatStreamMessage>).detail;
      if (detail.nodeId !== nodeId) return;

      if (detail.contentType === "text") {
        setMessages((prev) => {
          // Check if last message is a streaming assistant text -- append to it
          const last = prev[prev.length - 1];
          if (last && last.role === "assistant" && last.contentType === "text" && last.streaming) {
            return [
              ...prev.slice(0, -1),
              { ...last, content: last.content + (detail.text || "") },
            ];
          }
          // Create new assistant text message
          return [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              contentType: "text",
              content: detail.text || "",
              timestamp: new Date(),
              streaming: true,
            },
          ];
        });
      } else if (detail.contentType === "tool_use") {
        // Mark previous streaming text as complete (tool interrupted text)
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.streaming) {
            return prev.map((m) => (m.streaming ? { ...m, streaming: false } : m));
          }
          return prev;
        });
      }
    };

    window.addEventListener("chat:message", handleChatMessage);
    return () => window.removeEventListener("chat:message", handleChatMessage);
  }, [runId, nodeId]);

  // Listen for chat:complete events
  useEffect(() => {
    if (!runId || !nodeId) return;

    const handleChatComplete = (e: Event): void => {
      const detail = (e as CustomEvent<ChatCompleteMessage>).detail;
      if (detail.nodeId !== nodeId) return;

      // Mark execution as done
      setIsExecuting(false);

      // Mark all streaming messages as complete
      setMessages((prev) =>
        prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
      );

      // Add a completion system message
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "system",
          contentType: "complete",
          content: detail.result || "",
          timestamp: new Date(),
          durationMs: detail.durationMs,
          costUsd: detail.costUsd,
          numTurns: detail.numTurns,
          isError: detail.isError,
        },
      ]);

      setIsComplete(true);
    };

    window.addEventListener("chat:complete", handleChatComplete);
    return () => window.removeEventListener("chat:complete", handleChatComplete);
  }, [runId, nodeId]);

  const clearMessages = useCallback((): void => {
    setMessages([]);
    setIsComplete(false);
    setIsExecuting(false);
    if (nodeId) {
      messageCache.current.delete(nodeId);
    }
  }, [nodeId]);

  const sendMessage = useCallback(
    async (text: string): Promise<void> => {
      if (!runId || !nodeId) return;

      setIsSending(true);
      setIsExecuting(true);

      // Optimistic UI: add user message immediately
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "user",
          contentType: "text",
          content: text,
          timestamp: new Date(),
        },
      ]);

      // Reset completion state for new response
      setIsComplete(false);

      try {
        await sendFollowUpPrompt(runId, nodeId, text);
      } catch {
        // Mark the optimistic user message as failed
        setMessages((prev) => {
          const lastUserIdx = [...prev].reverse().findIndex((m) => m.role === "user");
          if (lastUserIdx === -1) return prev;
          const realIdx = prev.length - 1 - lastUserIdx;
          return prev.map((m, i) => (i === realIdx ? { ...m, failed: true } : m));
        });
        setIsExecuting(false);
      } finally {
        setIsSending(false);
      }
    },
    [runId, nodeId]
  );

  const cancelCurrentPrompt = useCallback(async (): Promise<void> => {
    if (!runId || !nodeId) return;

    try {
      await cancelPrompt(runId, nodeId);
    } catch {
      toast.warning(t("chat.cancelFailed"));
    }

    // Mark the last assistant message as interrupted
    setMessages((prev) => {
      const lastAssistantIdx = [...prev].reverse().findIndex((m) => m.role === "assistant");
      if (lastAssistantIdx === -1) return prev;
      const realIdx = prev.length - 1 - lastAssistantIdx;
      return prev.map((m, i) =>
        i === realIdx ? { ...m, streaming: false, interrupted: true } : m
      );
    });

    setIsExecuting(false);
  }, [runId, nodeId]);

  const editLastMessage = useCallback(async (): Promise<string | null> => {
    // Find the last user message
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return null;

    const realIdx = messages.length - 1 - lastUserIdx;
    const userMessageText = messages[realIdx].content;

    // Cancel if currently executing
    if (isExecuting) {
      await cancelCurrentPrompt();
    }

    // Remove the user message and everything after it
    setMessages((prev) => {
      const idx = prev.length - 1 - [...prev].reverse().findIndex((m) => m.role === "user");
      return prev.slice(0, idx);
    });

    return userMessageText;
  }, [messages, isExecuting, cancelCurrentPrompt]);

  return {
    messages,
    sendMessage,
    isComplete,
    isSending,
    isExecuting,
    cancelCurrentPrompt,
    editLastMessage,
    clearMessages,
  };
}
