import type { Workflow } from "./workflow.js";
import type { EffortLevel } from "./chain.js";

export type NodeType = "team" | "prompt";

export type NodeState =
  | "PENDING"
  | "RUNNING"
  | "CHECKING"
  | "PAUSED_FOR_REVIEW"
  | "COMPLETE"
  | "ERROR"
  | "SKIPPED";

export type RunState = "PENDING" | "RUNNING" | "PAUSED" | "COMPLETE" | "ERROR" | "CANCELLED";

/**
 * Categorises why a node transitioned to ERROR. Lets the UI swap in a
 * friendlier message and recovery CTA without parsing `errorMessage` strings.
 *
 * - `CONTEXT_OVERFLOW`: the model's prompt/output exceeded the context window.
 *   Recovery path is usually resume-from-this-node with a shorter input or a
 *   larger-context model.
 * - `GENERIC`: anything else (timeouts, non-zero exits without a recognised
 *   signal, handoff-file missing, etc.). No special UI treatment.
 */
export type NodeErrorKind = "CONTEXT_OVERFLOW" | "GENERIC";

export interface RunNodeLog {
  rawLogPath: string;
  cleanLogPath: string;
  exitCode: number | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface RunNode {
  id: string;
  /**
   * Kind of node. Defaults to "team" for legacy workflow runs (that ship
   * without this field). Prompt nodes come from a prompt-chain source.
   */
  nodeType?: NodeType;
  /** Team references are only present for team nodes. */
  teamId?: string;
  teamSlug?: string;
  label: string;
  state: NodeState;
  autoProceed: boolean;
  command: string;
  /**
   * Directory the Claude CLI runs in. For team nodes this is the team's
   * fsPath. For prompt nodes it's a run-scoped subfolder under workspaceRoot.
   */
  workingDir: string;
  timeoutSeconds: number;
  log: RunNodeLog;
  costUsd: number;
  durationMs: number;
  /** Optional per-node model override (e.g. "claude-opus-4-7"). */
  model?: string;
  /** Optional per-node effort level. Mapped to CLAUDE_CODE_EFFORT_LEVEL. */
  effort?: EffortLevel;
  /**
   * Resolved prompt text for this node. Set at run creation for prompt nodes
   * so the assembler doesn't have to re-derive it from a workflow snapshot.
   */
  prompt?: string;
  /**
   * Last error reason, present only when `state === "ERROR"`. Kept as a
   * structured tag so the UI can render a tailored recovery flow.
   */
  errorKind?: NodeErrorKind;
  /** Free-text error detail paired with {@link errorKind} for diagnostics. */
  errorMessage?: string;
}

export type RunSourceType = "workflow" | "chain";

export interface Run {
  _id: string;
  runId: string;
  /** Present when sourceType is "workflow". */
  workflowId?: string;
  /** Present when sourceType is "chain". */
  chainId?: string;
  /** Defaults to "workflow" for legacy docs. */
  sourceType?: RunSourceType;
  workflowSnapshot: Workflow;
  taskName: string;
  state: RunState;
  workspaceRoot: string;
  nodes: RunNode[];
  currentNodeIndex: number;
  resumedFrom?: { runId: string; startNodeIndex: number };
  /**
   * Ad-hoc prompt provided at Run-time, prepended to the first node's resolved
   * prompt for this run only (does not mutate the saved workflow). Empty or
   * missing means "use the first node's saved prompt as-is".
   */
  initialInput?: string;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
}
