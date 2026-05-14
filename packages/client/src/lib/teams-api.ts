import type { Team, ClaudeAssetDetail, ClaudeAssetKind } from "@o-team/shared";
import { apiGet, apiPost, apiPostMultipart, apiDelete } from "./api-client";

/** Response envelope for team list endpoint. */
interface TeamListResponse {
  teams: Team[];
}

/** Response envelope for team detail endpoint (includes full CLAUDE.md). */
interface TeamDetailResponse {
  team: Team & { claudeMdFull: string };
}

/** Response envelope for team creation endpoints. */
export interface TeamCreateResponse {
  team: Team;
}

/**
 * Fetch all teams from the API.
 *
 * @returns Array of Team objects
 * @throws {ApiError} On non-2xx response
 */
export async function fetchTeams(): Promise<Team[]> {
  const res = await apiGet<TeamListResponse>("/teams");
  return res.teams;
}

/**
 * Fetch a single team with full CLAUDE.md content.
 *
 * @param teamId - MongoDB ObjectId string
 * @returns Team object with claudeMdFull field
 * @throws {ApiError} On non-2xx response
 */
export async function fetchTeamDetail(teamId: string): Promise<Team & { claudeMdFull: string }> {
  const res = await apiGet<TeamDetailResponse>(`/teams/${teamId}`);
  return res.team;
}

/**
 * Lazy-load full content of a single `.claude/` asset (agent / skill / rule).
 *
 * @param teamId - MongoDB ObjectId string
 * @param kind - Asset kind discriminator
 * @param name - Asset name as exposed in claudeAssets
 * @returns Asset detail with parsed frontmatter and markdown body
 * @throws {ApiError} On non-2xx response (404 ASSET_NOT_FOUND for missing files)
 */
export async function fetchTeamAsset(
  teamId: string,
  kind: ClaudeAssetKind,
  name: string,
): Promise<ClaudeAssetDetail> {
  const params = new URLSearchParams({ kind, name }).toString();
  const res = await apiGet<{ asset: ClaudeAssetDetail }>(`/teams/${teamId}/asset?${params}`);
  return res.asset;
}

/**
 * Upload a team as a ZIP file.
 *
 * @param file - ZIP File object
 * @param name - Optional team name override
 * @returns Created Team object
 * @throws {ApiError} On non-2xx response
 */
export async function uploadTeamZip(file: File, name?: string): Promise<Team> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("source", "zip");
  if (name) formData.append("name", name);
  const res = await apiPostMultipart<TeamCreateResponse>("/teams", formData);
  return res.team;
}

/**
 * Import a team from a Git repository URL.
 *
 * @param gitUrl - HTTPS Git repository URL
 * @param name - Optional team name override
 * @returns Created Team object
 * @throws {ApiError} On non-2xx response
 */
export async function importTeamGit(gitUrl: string, name?: string): Promise<Team> {
  const res = await apiPost<TeamCreateResponse>("/teams", { source: "git", gitUrl, name });
  return res.team;
}

/**
 * Import a team from a local filesystem path.
 *
 * Auto-detects single team vs multi-team directory:
 * - If path contains CLAUDE.md, imports as single team → returns { team }
 * - If path has subdirectories with CLAUDE.md, batch-imports → returns { imported, errors }
 *
 * @param localPath - Absolute path to team directory or parent directory
 * @param name - Optional team name override (only used for single-team import)
 * @returns Single team result or batch import result
 * @throws {ApiError} On non-2xx response
 */
export async function importTeamLocal(
  localPath: string,
  name?: string,
): Promise<TeamCreateResponse | BatchImportResponse> {
  return apiPost<TeamCreateResponse | BatchImportResponse>("/teams", {
    source: "local",
    localPath,
    name,
  });
}

/** Type guard: check if response is a batch import result. */
export function isBatchImportResponse(
  res: TeamCreateResponse | BatchImportResponse,
): res is BatchImportResponse {
  return "imported" in res;
}

/** Response envelope for batch import endpoints. */
interface BatchImportResponse {
  imported: Team[];
  errors: { name: string; error: string }[];
}

/**
 * Batch import teams from a local parent directory containing team subdirs.
 *
 * @param localPath - Absolute path to parent directory
 * @returns Batch result with imported teams and per-subdir errors
 */
export async function batchImportLocal(localPath: string): Promise<BatchImportResponse> {
  return apiPost<BatchImportResponse>("/teams", { source: "local", localPath, batch: true });
}

/**
 * Batch upload multiple ZIP files as separate teams.
 *
 * @param files - Array of ZIP File objects
 * @returns Batch result with imported teams and per-file errors
 */
export async function batchUploadZips(files: File[]): Promise<BatchImportResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  return apiPostMultipart<BatchImportResponse>("/teams/batch", formData);
}

/**
 * Delete a team by ID.
 *
 * @param teamId - MongoDB ObjectId string
 * @throws {ApiError} On non-2xx response
 */
export async function deleteTeam(teamId: string): Promise<void> {
  await apiDelete(`/teams/${teamId}`);
}
