import type { FileNode, WorkspaceFileResponse } from "@o-team/shared";
import { apiGet } from "./api-client";

/** Response envelope for workspace tree endpoint. */
interface WorkspaceTreeResponse {
  tree: FileNode[];
}

/**
 * Fetch the workspace directory tree for a run.
 *
 * @param runId - Run identifier (e.g., "2026-03-23-001")
 * @returns Array of FileNode representing the recursive directory tree
 * @throws {ApiError} On non-2xx response
 */
export async function fetchWorkspaceTree(runId: string): Promise<FileNode[]> {
  const res = await apiGet<WorkspaceTreeResponse>(`/runs/${runId}/workspace`);
  return res.tree;
}

/**
 * Fetch a single file's content from the workspace.
 *
 * @param runId - Run identifier
 * @param filePath - Relative path from workspace root
 * @returns WorkspaceFileResponse with content, MIME type, encoding, and truncation info
 * @throws {ApiError} On non-2xx response
 */
export async function fetchWorkspaceFile(
  runId: string,
  filePath: string
): Promise<WorkspaceFileResponse> {
  return apiGet<WorkspaceFileResponse>(
    `/runs/${runId}/workspace/file?path=${encodeURIComponent(filePath)}`
  );
}

/**
 * Fetch directory tree for any allowed path (not just run workspaces).
 * Uses the generic /files/tree endpoint which allows team fsPath directories
 * and dataRoot subdirectories.
 *
 * @param dirPath - Absolute directory path on the server
 * @returns Array of FileNode representing the recursive directory tree
 * @throws {ApiError} On non-2xx response
 */
export async function fetchDirectoryTree(dirPath: string): Promise<FileNode[]> {
  return apiGet<FileNode[]>(`/files/tree?path=${encodeURIComponent(dirPath)}`);
}

/**
 * Fetch file content for any allowed absolute path.
 * Uses the generic /files/content endpoint.
 *
 * @param filePath - Absolute file path on the server
 * @returns WorkspaceFileResponse with content, MIME type, encoding, and truncation info
 * @throws {ApiError} On non-2xx response
 */
export async function fetchFileContent(filePath: string): Promise<WorkspaceFileResponse> {
  return apiGet<WorkspaceFileResponse>(
    `/files/content?path=${encodeURIComponent(filePath)}`
  );
}
