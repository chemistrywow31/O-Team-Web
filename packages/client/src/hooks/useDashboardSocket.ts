import { useEffect } from "react";
import type { RunNodeStateEvent, RunStateEvent, NodeActivityEvent } from "@o-team/shared";
import { socket, connectSocket } from "../lib/socket-client";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";

const TERMINAL_STATES = new Set(["COMPLETE", "ERROR", "CANCELLED"]);

/**
 * Subscribe to all active run rooms on the dashboard to receive live updates.
 *
 * Joins each run room on mount, handles run:node:state, run:state, and
 * run:node:activity events, and cleans up (leaves rooms, removes listeners)
 * on unmount or when runIds change.
 *
 * @param runIds - Array of active run IDs to monitor
 */
export function useDashboardSocket(runIds: string[]): void {
  const runIdsKey = runIds.join(",");

  useEffect(() => {
    if (runIds.length === 0) return;

    connectSocket();

    for (const runId of runIds) {
      socket.emit("join", { room: `run:${runId}` });
    }

    const handleNodeState = (event: RunNodeStateEvent): void => {
      useRunStore.getState().updateDashboardRun(event.runId, {});
    };

    const handleRunState = (event: RunStateEvent): void => {
      if (TERMINAL_STATES.has(event.state)) {
        useRunStore.getState().removeDashboardRun(event.runId);
      }
    };

    const handleNodeActivity = (event: NodeActivityEvent): void => {
      useUIStore.getState().setNodeActivity(event.nodeId, event.toolName);
    };

    socket.on("run:node:state", handleNodeState);
    socket.on("run:state", handleRunState);
    socket.on("run:node:activity", handleNodeActivity);

    return () => {
      for (const runId of runIds) {
        socket.emit("leave", { room: `run:${runId}` });
      }
      socket.off("run:node:state", handleNodeState);
      socket.off("run:state", handleRunState);
      socket.off("run:node:activity", handleNodeActivity);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runIdsKey]);
}
