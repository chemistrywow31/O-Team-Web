import type { Workflow, WorkflowNode, WorkflowEdge } from "@o-team/shared";
import { ApiError, apiGet, apiPost, apiPut, apiDelete } from "./api-client";

/** Response envelope for workflow list endpoint. */
interface WorkflowListResponse {
  workflows: Workflow[];
}

/** Response envelope for single workflow endpoints. */
interface WorkflowResponse {
  workflow: Workflow;
}

/** Data shape for creating a new workflow. */
export interface CreateWorkflowData {
  name: string;
  description?: string;
  isTemplate?: boolean;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/** Data shape for updating an existing workflow. */
export interface UpdateWorkflowData {
  name: string;
  description?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/**
 * Fetch all workflows, optionally filtered by template status.
 *
 * @param isTemplate - If defined, filter by isTemplate value
 * @returns Array of Workflow objects
 * @throws {ApiError} On non-2xx response
 */
export async function fetchWorkflows(isTemplate?: boolean): Promise<Workflow[]> {
  const query = isTemplate !== undefined ? `?isTemplate=${isTemplate}` : "";
  const res = await apiGet<WorkflowListResponse>(`/workflows${query}`);
  return res.workflows;
}

/**
 * Fetch a single workflow by ID.
 *
 * @param workflowId - MongoDB ObjectId string
 * @returns Workflow object
 * @throws {ApiError} On non-2xx response
 */
export async function fetchWorkflow(workflowId: string): Promise<Workflow> {
  const res = await apiGet<WorkflowResponse>(`/workflows/${workflowId}`);
  return res.workflow;
}

/**
 * Create a new workflow.
 *
 * @param data - Workflow creation data
 * @returns Created Workflow object
 * @throws {ApiError} On non-2xx response
 */
export async function createWorkflow(data: CreateWorkflowData): Promise<Workflow> {
  const res = await apiPost<WorkflowResponse>("/workflows", data);
  return res.workflow;
}

/**
 * Update an existing workflow.
 *
 * @param workflowId - MongoDB ObjectId string
 * @param data - Workflow update data
 * @returns Updated Workflow object
 * @throws {ApiError} On non-2xx response
 */
export async function updateWorkflow(workflowId: string, data: UpdateWorkflowData): Promise<Workflow> {
  const res = await apiPut<WorkflowResponse>(`/workflows/${workflowId}`, data);
  return res.workflow;
}

/**
 * Delete a workflow by ID.
 *
 * @param workflowId - MongoDB ObjectId string
 * @throws {ApiError} On non-2xx response
 */
export async function deleteWorkflow(workflowId: string): Promise<void> {
  await apiDelete(`/workflows/${workflowId}`);
}

/** Response from the generate-prompts endpoint. */
interface GeneratePromptsResponse {
  prompts: Array<{ nodeId: string; prompt: string }>;
}

/** Request body for generate-prompts endpoint. */
export interface GeneratePromptsRequest {
  nodeIds?: string[];
  objective?: string;
}

/**
 * Generate AI-assisted prompts for workflow nodes.
 *
 * @param workflowId - The workflow to generate prompts for
 * @param data - Optional nodeIds filter and objective override
 * @returns Array of generated prompts keyed by nodeId
 */
export async function generatePrompts(
  workflowId: string,
  data: GeneratePromptsRequest = {},
): Promise<Array<{ nodeId: string; prompt: string }>> {
  const res = await apiPost<GeneratePromptsResponse>(
    `/workflows/${workflowId}/generate-prompts`,
    data,
  );
  return res.prompts;
}

/** Result of parsing and validating an imported YAML workflow. */
export interface ImportYamlResult {
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  unresolvedTeams: string[];
}

/**
 * Export a workflow as a downloadable YAML file.
 *
 * Uses raw fetch (not apiGet) because the response is a binary blob,
 * not JSON. Triggers a browser download via a temporary anchor element.
 *
 * @param workflowId - MongoDB ObjectId string
 * @throws {ApiError} On non-2xx response
 */
export async function exportWorkflowYaml(workflowId: string): Promise<void> {
  const res = await fetch(`/api/v1/workflows/${workflowId}/export`);
  if (!res.ok) {
    const body = await res.json();
    throw new ApiError(body.error || "EXPORT_FAILED", body.message || "Export failed", res.status);
  }
  // Extract filename from Content-Disposition header, fallback to "workflow.yaml"
  const disposition = res.headers.get("Content-Disposition") || "";
  const filenameMatch = disposition.match(/filename="?([^"]+)"?/);
  const filename = filenameMatch ? filenameMatch[1] : "workflow.yaml";
  // Trigger browser download
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Import a YAML workflow by sending raw YAML text to the server.
 *
 * Uses raw fetch (not apiPost) because the request Content-Type is text/yaml,
 * not JSON. Returns the parsed import preview result.
 *
 * @param yamlContent - Raw YAML string
 * @returns Parsed import preview with nodes, edges, and unresolved team slugs
 * @throws {ApiError} On non-2xx response
 */
export async function importWorkflowYaml(yamlContent: string): Promise<ImportYamlResult> {
  const res = await fetch("/api/v1/workflows/import", {
    method: "POST",
    headers: { "Content-Type": "text/yaml" },
    body: yamlContent,
  });
  if (!res.ok) {
    const body = await res.json();
    throw new ApiError(body.error || "IMPORT_FAILED", body.message || "Import failed", res.status);
  }
  return res.json();
}
