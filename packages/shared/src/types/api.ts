import type { Run, RunState } from "./run.js";

export interface ErrorResponse {
  error: string;
  message: string;
  details?: unknown;
}

/** Query parameters for GET /runs endpoint. */
export interface RunsQueryParams {
  workflowId?: string;
  state?: RunState;
  limit?: number;
  offset?: number;
}

/** Response shape for GET /runs endpoint. */
export interface GetRunsResponse {
  runs: Run[];
  total: number;
}

/** Request body for POST /runs endpoint. */
export interface CreateRunRequest {
  workflowId: string;
  mode?: "full-auto" | "step-by-step";
  taskName?: string;
  resumeFromRunId?: string;
  startNodeIndex?: number;
}

/** Request body for sending a chat message to a paused node. */
export interface ChatMessageRequest {
  message: string;
}

/** Response after successfully sending a chat message. */
export interface ChatMessageResponse {
  sent: true;
}
