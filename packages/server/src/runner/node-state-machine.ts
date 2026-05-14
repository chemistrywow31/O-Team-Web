import type { NodeState, NodeErrorKind } from "@o-team/shared";
import { RunModel } from "../models/run.model.js";
import { emitNodeState } from "../socket/run-events.js";
import { logger } from "../logger.js";

/**
 * Valid state transitions for workflow nodes.
 *
 * PENDING -> RUNNING (start execution) | SKIPPED (cancel)
 * RUNNING -> CHECKING (process exited) | ERROR (timeout, direct kill)
 * CHECKING -> COMPLETE (exit 0 + autoProceed) | PAUSED_FOR_REVIEW (exit 0 + !autoProceed) | ERROR (exit != 0)
 * PAUSED_FOR_REVIEW -> COMPLETE (approve) | RUNNING (rerun) | SKIPPED (skip)
 * ERROR -> RUNNING (rerun)
 * COMPLETE -> RUNNING (rerun from complete)
 * SKIPPED -> [] (terminal)
 */
export const VALID_TRANSITIONS: Map<NodeState, NodeState[]> = new Map([
  ["PENDING", ["RUNNING", "SKIPPED", "PAUSED_FOR_REVIEW"]],
  ["RUNNING", ["CHECKING", "ERROR"]],
  ["CHECKING", ["COMPLETE", "PAUSED_FOR_REVIEW", "ERROR"]],
  ["PAUSED_FOR_REVIEW", ["COMPLETE", "RUNNING", "SKIPPED"]],
  ["ERROR", ["RUNNING"]],
  ["COMPLETE", ["RUNNING"]],
  ["SKIPPED", []],
]);

/**
 * Check whether a state transition is valid.
 *
 * @param from - Current node state
 * @param to - Target node state
 * @returns true if the transition is allowed
 */
export function validateTransition(from: NodeState, to: NodeState): boolean {
  const allowed = VALID_TRANSITIONS.get(from);
  if (!allowed) return false;
  return allowed.includes(to);
}

/** Optional metadata for state transitions. */
export interface TransitionMetadata {
  startedAt?: Date;
  finishedAt?: Date;
  errorMessage?: string;
  /**
   * Structured classification of why a node errored. Paired with
   * {@link errorMessage} on ERROR transitions so the UI can tailor the
   * recovery CTA (e.g. a prominent "resume from here" when context overflowed).
   */
  errorKind?: NodeErrorKind;
  approvedBy?: string;
  approvedAt?: Date;
  costUsd?: number;
  durationMs?: number;
}

/**
 * Atomically transition a node's state in the database and emit a Socket.IO event.
 *
 * Uses findOneAndUpdate with a state precondition to prevent race conditions.
 * If the current DB state does not match `fromState`, the update is rejected.
 *
 * @param runId - The run ID
 * @param nodeId - The node ID
 * @param fromState - Expected current state (precondition)
 * @param toState - Target state
 * @param metadata - Optional metadata (startedAt, finishedAt, errorMessage, etc.)
 * @returns The updated Run document
 * @throws Error if the transition is invalid or the state precondition fails
 */
export async function transitionNode(
  runId: string,
  nodeId: string,
  fromState: NodeState,
  toState: NodeState,
  metadata?: TransitionMetadata,
): Promise<unknown> {
  // Validate the transition
  if (!validateTransition(fromState, toState)) {
    throw new Error(`Invalid state transition: ${fromState} -> ${toState}`);
  }

  // Build the $set update object
  const $set: Record<string, unknown> = {
    "nodes.$.state": toState,
  };

  // Map metadata to nested DB fields
  if (metadata?.startedAt) {
    $set["nodes.$.log.startedAt"] = metadata.startedAt;
  }
  if (metadata?.finishedAt) {
    $set["nodes.$.log.finishedAt"] = metadata.finishedAt;
  }
  if (metadata?.errorMessage) {
    // Mirror errorMessage onto the node doc so it's queryable alongside
    // errorKind (log subdoc is legacy; the schema now hosts both on the node).
    $set["nodes.$.errorMessage"] = metadata.errorMessage;
    $set["nodes.$.log.errorMessage"] = metadata.errorMessage;
  }
  if (metadata?.errorKind) {
    $set["nodes.$.errorKind"] = metadata.errorKind;
  }
  // Transitioning OUT of ERROR (rerun, etc.) clears the stale classification.
  if (toState !== "ERROR" && fromState === "ERROR") {
    $set["nodes.$.errorKind"] = null;
    $set["nodes.$.errorMessage"] = null;
  }
  if (metadata?.approvedBy) {
    $set["nodes.$.log.approvedBy"] = metadata.approvedBy;
  }
  if (metadata?.approvedAt) {
    $set["nodes.$.log.approvedAt"] = metadata.approvedAt;
  }
  if (metadata?.costUsd !== undefined) {
    $set["nodes.$.costUsd"] = metadata.costUsd;
  }
  if (metadata?.durationMs !== undefined) {
    $set["nodes.$.durationMs"] = metadata.durationMs;
  }

  // Atomic update with state precondition
  const updated = await RunModel.findOneAndUpdate(
    { runId, "nodes.id": nodeId, "nodes.state": fromState },
    { $set },
    { new: true },
  ).exec();

  if (!updated) {
    throw new Error(
      `State transition conflict -- node ${nodeId} no longer in expected state ${fromState}`,
    );
  }

  logger.info("Node state transitioned", { runId, nodeId, from: fromState, to: toState });

  // Emit Socket.IO event after successful DB update
  emitNodeState(runId, nodeId, toState, metadata);

  return updated;
}
