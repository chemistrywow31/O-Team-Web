import type { RunState, NodeState, NodeErrorKind, ChatStreamMessage, ChatCompleteMessage, AgentActivityEvent } from "@o-team/shared";
import { getIO } from "./index.js";

/**
 * Emit a run:state event to the run:{runId} room.
 *
 * @param runId - The run ID
 * @param state - The new run state
 * @param extra - Optional extra fields (startedAt, finishedAt)
 */
export function emitRunState(
  runId: string,
  state: RunState,
  extra?: { startedAt?: Date; finishedAt?: Date },
): void {
  const io = getIO();
  io.to(`run:${runId}`).emit("run:state", {
    event: "run:state",
    runId,
    state,
    ...extra,
  });
}

/**
 * Emit a run:node:state event to the run:{runId} room.
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param state - The new node state
 * @param extra - Optional extra fields (errorMessage, startedAt, finishedAt)
 */
export function emitNodeState(
  runId: string,
  nodeId: string,
  state: NodeState,
  extra?: {
    errorMessage?: string;
    errorKind?: NodeErrorKind;
    startedAt?: Date;
    finishedAt?: Date;
    costUsd?: number;
    durationMs?: number;
  },
): void {
  const io = getIO();
  io.to(`run:${runId}`).emit("run:node:state", {
    event: "run:node:state",
    runId,
    nodeId,
    state,
    ...extra,
  });
}

/**
 * Emit a run:complete event to the run:{runId} room.
 * Sent when a run reaches a terminal state (COMPLETE, ERROR, CANCELLED).
 *
 * @param runId - The run ID
 * @param state - The terminal run state
 * @param finishedAt - When the run finished
 */
export function emitRunComplete(
  runId: string,
  state: RunState,
  finishedAt: Date,
): void {
  const io = getIO();
  io.to(`run:${runId}`).emit("run:complete", {
    event: "run:complete",
    runId,
    state,
    finishedAt,
  });
}

/**
 * Emit a pty:output event to the run:{runId}:node:{nodeId} room.
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param data - The PTY output data (batched)
 */
export function emitPtyOutput(runId: string, nodeId: string, data: string): void {
  const io = getIO();
  io.to(`run:${runId}:node:${nodeId}`).emit("pty:output", {
    event: "pty:output",
    nodeId,
    source: "pty",
    data,
  });
}

/**
 * Emit a pty:output event with source:'chat' to the run:{runId}:node:{nodeId} room.
 * Used for chat PTY output (independent from main execution PTY).
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param data - The chat PTY output data (batched)
 */
export function emitChatOutput(runId: string, nodeId: string, data: string): void {
  const io = getIO();
  io.to(`run:${runId}:node:${nodeId}`).emit("pty:output", {
    event: "pty:output",
    nodeId,
    source: "chat",
    data,
  });
}

/**
 * Emit a chat:ready event to the run:{runId} room.
 * Notifies the frontend that a chat PTY session is ready to receive messages.
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 */
export function emitChatReady(runId: string, nodeId: string): void {
  const io = getIO();
  io.to(`run:${runId}`).emit("chat:ready", {
    event: "chat:ready",
    runId,
    nodeId,
  });
}

/**
 * Emit a chat:message event to the run:{runId}:node:{nodeId} room.
 * Carries a structured ChatStreamMessage (text or tool_use).
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param message - The structured chat stream message
 */
export function emitChatMessage(runId: string, nodeId: string, message: ChatStreamMessage): void {
  const io = getIO();
  io.to(`run:${runId}:node:${nodeId}`).emit("chat:message", message);
}

/**
 * Emit a chat:complete event to the run:{runId}:node:{nodeId} room.
 * Carries a ChatCompleteMessage with result metadata.
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param message - The structured chat complete message
 */
export function emitChatComplete(runId: string, nodeId: string, message: ChatCompleteMessage): void {
  const io = getIO();
  io.to(`run:${runId}:node:${nodeId}`).emit("chat:complete", message);
}

/**
 * Emit a run:node:activity event to the run:{runId} room.
 * Lightweight event for node tool activity display on canvas.
 */
export function emitNodeActivity(runId: string, nodeId: string, toolName: string | null): void {
  const io = getIO();
  io.to(`run:${runId}`).emit("run:node:activity", {
    runId,
    nodeId,
    toolName,
  });
}

/**
 * Emit a run:node:agent-activity event to the run:{runId} room.
 * Carries agent lifecycle updates (spawn, progress, complete) for the agent monitor UI.
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param event - The agent activity event payload
 */
export function emitAgentActivity(runId: string, nodeId: string, event: AgentActivityEvent): void {
  const io = getIO();
  io.to(`run:${runId}`).emit("run:node:agent-activity", event);
}
