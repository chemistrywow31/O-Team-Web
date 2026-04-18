import { useState, useEffect } from "react";
import type { ChatStreamMessage, AgentActivityEvent } from "@o-team/shared";
import type { ActiveTool, ActiveAgent } from "./useChat";

/**
 * Lightweight hook that tracks active tools and agents for the activity monitor.
 *
 * Listens to chat:message (tool_use), chat:complete, and agent:activity CustomEvents.
 * Separate from useChat to avoid duplicating full message state.
 *
 * @param runId - Active run ID, or null
 * @param nodeId - Selected node ID, or null
 */
export function useActivity(
  runId: string | null,
  nodeId: string | null
): {
  activeTools: ActiveTool[];
  activeAgents: ActiveAgent[];
} {
  const [activeTools, setActiveTools] = useState<ActiveTool[]>([]);
  const [activeAgents, setActiveAgents] = useState<ActiveAgent[]>([]);

  // Reset on nodeId change
  useEffect(() => {
    setActiveTools([]);
    setActiveAgents([]);
  }, [nodeId]);

  // Listen for chat:message (tool_use) events
  useEffect(() => {
    if (!runId || !nodeId) return;

    const handleChatMessage = (e: Event): void => {
      const detail = (e as CustomEvent<ChatStreamMessage>).detail;
      if (detail.nodeId !== nodeId) return;

      if (detail.contentType === "tool_use") {
        setActiveTools((prev) => {
          const existing = prev.find((t) => t.toolName === detail.toolName);
          if (existing) {
            return prev.map((t) =>
              t.toolName === detail.toolName
                ? { ...t, toolInput: detail.toolInput }
                : t
            );
          }
          return [...prev, { toolName: detail.toolName || "Tool", toolInput: detail.toolInput, startedAt: new Date() }];
        });
      } else if (detail.contentType === "text") {
        // Text after tools means tool finished
        setActiveTools([]);
      }
    };

    window.addEventListener("chat:message", handleChatMessage);
    return () => window.removeEventListener("chat:message", handleChatMessage);
  }, [runId, nodeId]);

  // Listen for chat:complete events — clear all activity
  useEffect(() => {
    if (!runId || !nodeId) return;

    const handleComplete = (e: Event): void => {
      const detail = (e as CustomEvent<{ nodeId: string }>).detail;
      if (detail.nodeId !== nodeId) return;
      setActiveTools([]);
      setActiveAgents([]);
    };

    window.addEventListener("chat:complete", handleComplete);
    return () => window.removeEventListener("chat:complete", handleComplete);
  }, [runId, nodeId]);

  // Listen for agent:activity events
  useEffect(() => {
    if (!runId || !nodeId) return;

    const handleAgentActivity = (e: Event): void => {
      const detail = (e as CustomEvent<AgentActivityEvent>).detail;
      if (detail.nodeId !== nodeId) return;

      setActiveAgents((prev) => {
        if (detail.status === "completed") {
          return prev.filter((a) => a.taskId !== detail.taskId);
        }
        const existing = prev.findIndex((a) => a.taskId === detail.taskId);
        const agent: ActiveAgent = {
          taskId: detail.taskId,
          agentName: detail.agentName,
          agentType: detail.agentType,
          description: detail.description,
          lastTool: detail.lastTool,
          tokenCount: detail.tokenCount,
          status: detail.status,
        };
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = agent;
          return updated;
        }
        return [...prev, agent];
      });
    };

    window.addEventListener("agent:activity", handleAgentActivity);
    return () => window.removeEventListener("agent:activity", handleAgentActivity);
  }, [runId, nodeId]);

  return { activeTools, activeAgents };
}
