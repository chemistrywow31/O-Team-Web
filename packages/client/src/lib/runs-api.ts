import type { Run, RunsQueryParams, GetRunsResponse } from "@o-team/shared";
import { apiGet, apiPost, apiPut, apiDelete } from "./api-client";

/** Execution mode controlling autoProceed behavior for all nodes. */
export type ExecutionMode = "full-auto" | "step-by-step";

/** Response envelope for single run endpoints. */
interface RunResponse {
  run: Run;
}

/**
 * Create and start a new run for a workflow.
 *
 * @param workflowId - MongoDB ObjectId string of the workflow to execute
 * @param mode - Execution mode: "full-auto" or "step-by-step" (default)
 * @param taskName - Optional task name for the run (auto-generated if omitted)
 * @returns Created Run object
 * @throws {ApiError} On non-2xx response
 */
export async function createRun(
  workflowId: string,
  mode: ExecutionMode = "step-by-step",
  taskName?: string,
  resumeFromRunId?: string,
  startNodeIndex?: number,
  initialInput?: string,
): Promise<Run> {
  const res = await apiPost<RunResponse>("/runs", {
    workflowId,
    mode,
    ...(taskName ? { taskName } : {}),
    ...(resumeFromRunId ? { resumeFromRunId } : {}),
    ...(startNodeIndex !== undefined ? { startNodeIndex } : {}),
    ...(initialInput && initialInput.trim() ? { initialInput: initialInput.trim() } : {}),
  });
  return res.run;
}

/**
 * Fetch a single run by ID.
 *
 * @param runId - Run identifier (e.g., "2026-03-23-001")
 * @returns Run object with current state
 * @throws {ApiError} On non-2xx response
 */
export async function fetchRun(runId: string): Promise<Run> {
  const res = await apiGet<RunResponse>(`/runs/${runId}`);
  return res.run;
}

/**
 * Fetch a paginated list of runs with optional filtering.
 *
 * @param params - Query parameters for filtering and pagination
 * @returns Object with runs array and total count
 * @throws {ApiError} On non-2xx response
 */
export async function fetchRuns(params?: RunsQueryParams): Promise<GetRunsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.workflowId) searchParams.set("workflowId", params.workflowId);
  if (params?.state) searchParams.set("state", params.state);
  if (params?.limit !== undefined) searchParams.set("limit", String(params.limit));
  if (params?.offset !== undefined) searchParams.set("offset", String(params.offset));
  const qs = searchParams.toString();
  return apiGet<GetRunsResponse>(`/runs${qs ? `?${qs}` : ""}`);
}

/**
 * Approve a PAUSED_FOR_REVIEW node to continue pipeline execution.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier to approve
 * @returns Updated Run object
 * @throws {ApiError} On non-2xx response (400 NODE_NOT_PAUSED, 404 RUN_NOT_FOUND)
 */
export async function approveNode(runId: string, nodeId: string): Promise<Run> {
  const res = await apiPost<RunResponse>(
    `/runs/${runId}/nodes/${nodeId}/approve`,
    {},
  );
  return res.run;
}

/**
 * Rerun an ERROR, COMPLETE, or PAUSED_FOR_REVIEW node.
 * Resets downstream nodes to PENDING.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier to rerun
 * @returns Updated Run object
 * @throws {ApiError} On non-2xx response (400 INVALID_NODE_STATE, 404 RUN_NOT_FOUND)
 */
export async function rerunNode(runId: string, nodeId: string): Promise<Run> {
  const res = await apiPost<RunResponse>(
    `/runs/${runId}/nodes/${nodeId}/rerun`,
    {},
  );
  return res.run;
}

/**
 * Cancel an active run. Kills the current process and skips remaining nodes.
 *
 * @param runId - Run identifier
 * @returns Updated Run object with CANCELLED state
 * @throws {ApiError} On non-2xx response (400 RUN_NOT_ACTIVE, 404 RUN_NOT_FOUND)
 */
export async function cancelRun(runId: string): Promise<Run> {
  const res = await apiPost<RunResponse>(`/runs/${runId}/cancel`, {});
  return res.run;
}

/**
 * Delete a run and its workspace directory.
 * Only works for terminal-state runs (COMPLETE, ERROR, CANCELLED).
 *
 * @param runId - Run identifier
 * @throws {ApiError} On non-2xx response (400 RUN_NOT_TERMINAL, 404 RUN_NOT_FOUND)
 */
export async function deleteRun(runId: string): Promise<void> {
  await apiDelete(`/runs/${runId}`);
}

/** Response envelope for prompt endpoint. */
interface PromptResponse {
  content: string | null;
}

/**
 * Fetch the assembled prompt for a node execution.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier
 * @returns Prompt content or null if no prompt.md exists
 * @throws {ApiError} On non-2xx response
 */
export async function fetchNodePrompt(
  runId: string,
  nodeId: string,
): Promise<string | null> {
  const res = await apiGet<PromptResponse>(
    `/runs/${runId}/nodes/${nodeId}/prompt`,
  );
  return res.content;
}

/** Response envelope for output endpoint. */
interface OutputResponse {
  content: string | null;
}

/** Response envelope for output write endpoint. */
interface OutputWriteResponse {
  written: boolean;
  path: string;
}

/**
 * Fetch the output.md content for a node.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier
 * @returns Output content or null if no output.md exists
 * @throws {ApiError} On non-2xx response
 */
export async function fetchNodeOutput(
  runId: string,
  nodeId: string,
): Promise<string | null> {
  const res = await apiGet<OutputResponse>(
    `/runs/${runId}/nodes/${nodeId}/output`,
  );
  return res.content;
}

/**
 * Write output.md content for a paused node.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier
 * @param content - Markdown content to write
 * @returns Write confirmation with file path
 * @throws {ApiError} On non-2xx response (409 NODE_NOT_PAUSED)
 */
export async function updateNodeOutput(
  runId: string,
  nodeId: string,
  content: string,
): Promise<OutputWriteResponse> {
  return apiPut<OutputWriteResponse>(
    `/runs/${runId}/nodes/${nodeId}/output`,
    { content },
  );
}

/**
 * Skip a PAUSED_FOR_REVIEW node with pass-through context.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier to skip
 * @returns Updated Run object
 * @throws {ApiError} On non-2xx response (400 NODE_NOT_PAUSED)
 */
export async function skipNode(
  runId: string,
  nodeId: string,
): Promise<Run> {
  const res = await apiPost<RunResponse>(
    `/runs/${runId}/nodes/${nodeId}/skip`,
    {},
  );
  return res.run;
}

/** Response envelope for log endpoint. */
interface LogResponse {
  content: string;
  totalBytes: number;
  offset: number;
}

/**
 * Fetch paginated log content for a node.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier
 * @param type - Log type: "clean" (default) or "raw"
 * @param offset - Byte offset to start reading from (default: 0)
 * @param limit - Maximum bytes to read (default: 10000)
 * @returns Log content with pagination metadata
 * @throws {ApiError} On non-2xx response
 */
export async function fetchNodeLog(
  runId: string,
  nodeId: string,
  type: "clean" | "raw" = "clean",
  offset = 0,
  limit = 10000,
): Promise<LogResponse> {
  return apiGet<LogResponse>(
    `/runs/${runId}/nodes/${nodeId}/log?type=${type}&offset=${offset}&limit=${limit}`,
  );
}
