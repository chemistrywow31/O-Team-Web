import type { RunState, NodeState } from "./run.js";

export interface RunStateEvent {
  runId: string;
  state: RunState;
}

export interface RunNodeStateEvent {
  runId: string;
  nodeId: string;
  state: NodeState;
  errorMessage?: string;
  startedAt?: string;
  finishedAt?: string;
  costUsd?: number;
  durationMs?: number;
}

export interface RunCompleteEvent {
  runId: string;
  state: RunState;
  finishedAt?: string;
}

export interface PtyOutputEvent {
  nodeId: string;
  source: "pty" | "chat";
  data: string;
}

export interface WorkspaceChangeEvent {
  runId: string;
  type: "add" | "change" | "unlink";
  path: string;
}

export interface ReconnectCatchupEvent {
  nodeId: string;
  logOffset: number;
}

/** Emitted when a chat PTY session is ready to receive messages. */
export interface ChatReadyEvent {
  event: "chat:ready";
  runId: string;
  nodeId: string;
}

/** Structured chat message from JSON stream parsing. Emitted as chat:message Socket.IO event. */
export interface ChatStreamMessage {
  runId: string;
  nodeId: string;
  contentType: "text" | "tool_use";
  text?: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
}

/** Execution complete message from JSON stream result. Emitted as chat:complete Socket.IO event. */
export interface ChatCompleteMessage {
  runId: string;
  nodeId: string;
  result: string;
  durationMs: number;
  costUsd: number;
  isError: boolean;
  numTurns: number;
}

/** Lightweight activity update for a node, emitted to run-level room. */
export interface NodeActivityEvent {
  runId: string;
  nodeId: string;
  /** Current tool name, or null when activity cleared */
  toolName: string | null;
}

/** Agent activity event for monitoring subagent lifecycle. Emitted to run-level room. */
export interface AgentActivityEvent {
  runId: string;
  nodeId: string;
  /** Agent task ID from stream */
  taskId: string;
  /** Agent name (from spawn input) */
  agentName: string;
  /** What the agent is currently doing */
  description: string;
  /** Agent type (general-purpose, Explore, etc.) */
  agentType: string;
  /** Current status */
  status: "running" | "completed";
  /** Last tool used by this agent */
  lastTool?: string;
  /** Token usage */
  tokenCount?: number;
}
