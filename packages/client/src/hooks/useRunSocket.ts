import { useEffect } from "react";
import type {
  RunNodeStateEvent,
  RunStateEvent,
  RunCompleteEvent,
  ReconnectCatchupEvent,
  WorkspaceChangeEvent,
  PtyOutputEvent,
  ChatReadyEvent,
  ChatStreamMessage,
  ChatCompleteMessage,
  NodeActivityEvent,
  AgentActivityEvent,
} from "@o-team/shared";
import { socket, connectSocket } from "../lib/socket-client";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";
import { fetchRun, fetchNodeLog } from "../lib/runs-api";

/**
 * React hook that bridges Socket.IO events to the runStore.
 *
 * Manages room join/leave lifecycle for both run-level and node-level events.
 * Uses useRunStore.getState() for callbacks to avoid re-subscription on store updates.
 *
 * @param runId - Active run ID to subscribe to, or null
 * @param selectedNodeId - Currently selected node ID for PTY output, or null
 * @returns Object containing the socket instance for direct use (e.g., pty:output listener)
 */
export function useRunSocket(
  runId: string | null,
  selectedNodeId: string | null
): { socket: typeof socket } {
  // Run-level room and events
  useEffect(() => {
    if (!runId) return;

    connectSocket();
    socket.emit("join", { room: `run:${runId}` });

    // Re-fetch run state to catch events emitted before we joined the room
    void fetchRun(runId)
      .then((run) => {
        useRunStore.getState().setActiveRun(run);
      })
      .catch(() => {});

    const handleNodeState = (event: RunNodeStateEvent): void => {
      useRunStore.getState().handleNodeStateUpdate(event);
      // Fresh state arrived — clear any stale sync warning
      useUIStore.getState().setSyncStale(false);
    };

    const handleRunState = (event: RunStateEvent): void => {
      useRunStore.getState().handleRunComplete(event);
    };

    const handleRunComplete = (event: RunCompleteEvent): void => {
      useRunStore.getState().handleRunComplete({
        runId: event.runId,
        state: event.state,
      });
      // Clear all node activities on run completion
      useUIStore.getState().clearAllActivities();
    };

    const handleNodeActivity = (event: NodeActivityEvent): void => {
      useUIStore.getState().setNodeActivity(event.nodeId, event.toolName);
    };

    const handleAgentActivity = (event: AgentActivityEvent): void => {
      window.dispatchEvent(new CustomEvent("agent:activity", { detail: event }));
    };

    socket.on("run:node:state", handleNodeState);
    socket.on("run:state", handleRunState);
    socket.on("run:complete", handleRunComplete);
    socket.on("run:node:activity", handleNodeActivity);
    socket.on("run:node:agent-activity", handleAgentActivity);

    return () => {
      socket.emit("leave", { room: `run:${runId}` });
      socket.off("run:node:state", handleNodeState);
      socket.off("run:state", handleRunState);
      socket.off("run:complete", handleRunComplete);
      socket.off("run:node:activity", handleNodeActivity);
      socket.off("run:node:agent-activity", handleAgentActivity);
    };
  }, [runId]);

  // Node-level PTY room + chat:output routing
  useEffect(() => {
    if (!runId || !selectedNodeId) return;

    socket.emit("join", { room: `run:${runId}:node:${selectedNodeId}` });

    const handlePtyOutput = (event: PtyOutputEvent): void => {
      if (event.source === "chat") {
        // Dispatch to chat UI via CustomEvent (same pattern as pty:catchup and workspace:change)
        window.dispatchEvent(new CustomEvent("chat:output", { detail: event }));
      }
      // Note: source="pty" events are already handled by TerminalTab's direct socket listener
    };

    const handleChatMessage = (event: ChatStreamMessage): void => {
      window.dispatchEvent(new CustomEvent("chat:message", { detail: event }));
    };

    const handleChatComplete = (event: ChatCompleteMessage): void => {
      window.dispatchEvent(new CustomEvent("chat:complete", { detail: event }));
    };

    socket.on("pty:output", handlePtyOutput);
    socket.on("chat:message", handleChatMessage);
    socket.on("chat:complete", handleChatComplete);

    return () => {
      socket.emit("leave", { room: `run:${runId}:node:${selectedNodeId}` });
      socket.off("pty:output", handlePtyOutput);
      socket.off("chat:message", handleChatMessage);
      socket.off("chat:complete", handleChatComplete);
    };
  }, [runId, selectedNodeId]);

  // Reconnection: re-join room, re-fetch state, handle catch-up
  useEffect(() => {
    if (!runId) return;

    const handleReconnect = (): void => {
      // Re-join the run room
      socket.emit("join", { room: `run:${runId}` });

      // Re-fetch run state to sync UI
      void fetchRun(runId)
        .then((run) => {
          useRunStore.getState().setActiveRun(run);
        })
        .catch(() => {
          // Mark data as potentially stale so the UI can warn the user
          useUIStore.getState().setSyncStale(true);
        });
    };

    const handleCatchup = (event: ReconnectCatchupEvent): void => {
      // Fetch missed log content from offset (large limit to get all remaining)
      void fetchNodeLog(runId, event.nodeId, "raw", event.logOffset, 10_000_000)
        .then((result) => {
          if (result.content) {
            // Dispatch CustomEvent for terminal to consume catch-up data
            const catchupEvent = new CustomEvent("pty:catchup", {
              detail: { nodeId: event.nodeId, content: result.content },
            });
            window.dispatchEvent(catchupEvent);
          }
        })
        .catch(() => {
          // Silently fail
        });
    };

    socket.on("connect", handleReconnect);
    socket.on("catchup:required", handleCatchup);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("catchup:required", handleCatchup);
    };
  }, [runId]);

  // Chat ready events: dispatch as CustomEvent for useChat hook
  useEffect(() => {
    if (!runId) return;

    const handleChatReady = (event: ChatReadyEvent): void => {
      window.dispatchEvent(new CustomEvent("chat:ready", { detail: event }));
    };

    socket.on("chat:ready", handleChatReady);
    return () => {
      socket.off("chat:ready", handleChatReady);
    };
  }, [runId]);

  // Workspace file change events: dispatch as CustomEvent for WorkspaceViewer
  useEffect(() => {
    if (!runId) return;

    const handleWorkspaceChange = (event: WorkspaceChangeEvent): void => {
      const wsEvent = new CustomEvent("workspace:change", {
        detail: event,
      });
      window.dispatchEvent(wsEvent);
    };

    socket.on("workspace:change", handleWorkspaceChange);

    return () => {
      socket.off("workspace:change", handleWorkspaceChange);
    };
  }, [runId]);

  return { socket };
}
