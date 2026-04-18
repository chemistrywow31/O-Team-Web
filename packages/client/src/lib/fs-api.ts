import type { FsBrowseResponse } from "@o-team/shared";
import { apiGet } from "./api-client";

/**
 * Fetch directory listing from the fs-browse API.
 *
 * @param dirPath - Absolute path to list (omit for home directory)
 * @returns FsBrowseResponse with currentPath and entries
 * @throws {ApiError} On non-2xx response
 */
export async function fetchDirectories(dirPath?: string): Promise<FsBrowseResponse> {
  const params = dirPath ? `?path=${encodeURIComponent(dirPath)}` : "";
  return apiGet<FsBrowseResponse>(`/fs/browse${params}`);
}
