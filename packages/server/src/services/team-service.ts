import path from "path";
import { mkdir, readFile, readdir, writeFile, rm, stat, symlink, unlink, access, rename } from "fs/promises";
import AdmZip from "adm-zip";
import { simpleGit } from "simple-git";
import type { Team } from "@o-team/shared";
import { TeamModel } from "../models/team.model.js";
import { generateUniqueSlug } from "../utils/slug.js";
import { parseName, parsePreview, countAgents } from "../utils/claude-md-parser.js";
import { detectEntrySkill } from "../utils/entry-skill-detector.js";
import { detectClaudeAssets, readClaudeAssetDetail } from "../utils/claude-assets-detector.js";
import type { ClaudeAssetDetail, ClaudeAssetKind } from "@o-team/shared";
import { validateZip } from "./zip-validator.js";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { ServiceError } from "../utils/service-error.js";

// Re-export ServiceError for backward compatibility
export { ServiceError };

/**
 * Service class encapsulating all Team CRUD operations.
 * All methods are static since no instance state is needed.
 */
export class TeamService {
  /**
   * Create a team from a ZIP file buffer.
   *
   * Validates the ZIP, extracts contents, parses CLAUDE.md metadata,
   * and saves the team to the database.
   *
   * @param buffer - The ZIP file buffer
   * @param originalName - Original filename of the uploaded ZIP
   * @param customName - Optional custom team name (overrides CLAUDE.md H1)
   * @returns The created Team document
   * @throws ServiceError with code INVALID_ZIP if validation fails
   */
  static async createFromZip(
    buffer: Buffer,
    originalName: string,
    customName?: string,
  ): Promise<Team> {
    const result = validateZip(buffer);
    if (!result.valid) {
      throw new ServiceError(result.error!, result.message!);
    }

    const rootPrefix = result.rootPrefix ?? "";
    const zip = new AdmZip(buffer);
    const entries = zip.getEntries();

    // Read CLAUDE.md content from ZIP
    const claudeMdEntry = entries.find(
      (e) => e.entryName === `${rootPrefix}CLAUDE.md`,
    );
    const claudeMdContent = claudeMdEntry
      ? claudeMdEntry.getData().toString("utf-8")
      : "";

    // Determine team name
    let name: string;
    if (customName) {
      name = customName;
    } else {
      const parsed = parseName(claudeMdContent);
      name = parsed ?? originalName.replace(/\.zip$/i, "");
    }

    const claudeMdPreview = parsePreview(claudeMdContent);
    const slug = await generateUniqueSlug(name);
    const targetDir = path.resolve(config.dataRoot, "teams", slug);

    // Create target directory
    await mkdir(targetDir, { recursive: true });

    // Extract ZIP entries to target dir, stripping rootPrefix (skip symlinks)
    const SYMLINK_FLAG = 0o120000;
    for (const entry of entries) {
      const unixAttrs = (entry.header.attr >>> 16) & 0xffff;
      if ((unixAttrs & SYMLINK_FLAG) === SYMLINK_FLAG) {
        continue;
      }
      if (entry.isDirectory) {
        const dirPath = entry.entryName.startsWith(rootPrefix)
          ? entry.entryName.slice(rootPrefix.length)
          : entry.entryName;
        if (dirPath) {
          await mkdir(path.join(targetDir, dirPath), { recursive: true });
        }
        continue;
      }

      const entryPath = entry.entryName.startsWith(rootPrefix)
        ? entry.entryName.slice(rootPrefix.length)
        : entry.entryName;
      if (!entryPath) {
        continue;
      }

      const fullPath = path.join(targetDir, entryPath);
      const dir = path.dirname(fullPath);
      await mkdir(dir, { recursive: true });

      await writeFile(fullPath, entry.getData());
    }

    const agentCount = await countAgents(targetDir);
    const entrySkill = await detectEntrySkill(targetDir);
    const claudeAssets = await detectClaudeAssets(targetDir);

    const team = await TeamModel.create({
      name,
      slug,
      source: "zip",
      sourceMeta: { originalName },
      fsPath: targetDir,
      claudeMdPreview,
      agentCount,
      entrySkill,
      claudeAssets,
    });

    return team as unknown as Team;
  }

  /**
   * Create multiple teams from a single ZIP containing team subdirectories.
   * Each top-level directory with a CLAUDE.md is treated as a separate team.
   *
   * @param buffer - The ZIP file buffer
   * @param originalName - Original filename of the uploaded ZIP
   * @returns Results with imported teams and any errors per subdirectory
   */
  static async createBatchFromZip(
    buffer: Buffer,
    originalName: string,
  ): Promise<{ imported: Team[]; errors: { name: string; error: string }[] }> {
    const SYMLINK_FLAG_CONST = 0o120000;
    const zip = new AdmZip(buffer);
    const entries = zip.getEntries();

    if (entries.length === 0) {
      throw new ServiceError("INVALID_ZIP", "ZIP file is empty");
    }

    // Check size limits
    const maxEntries = 50000;
    if (entries.length > maxEntries) {
      throw new ServiceError("INVALID_ZIP", `Too many entries (max ${maxEntries})`);
    }

    // Check path traversal
    for (const entry of entries) {
      if (entry.entryName.includes("..")) {
        throw new ServiceError("INVALID_ZIP", "Path traversal detected");
      }
    }

    // Find top-level directories that contain CLAUDE.md
    const topLevelDirs = new Set<string>();
    for (const entry of entries) {
      const firstSlash = entry.entryName.indexOf("/");
      if (firstSlash > 0) {
        topLevelDirs.add(entry.entryName.slice(0, firstSlash));
      }
    }

    const teamDirs = [...topLevelDirs].filter((dir) =>
      entries.some((e) => e.entryName === `${dir}/CLAUDE.md`),
    );

    if (teamDirs.length === 0) {
      throw new ServiceError(
        "INVALID_ZIP",
        "No team directories found (each must contain CLAUDE.md)",
      );
    }

    const imported: Team[] = [];
    const errors: { name: string; error: string }[] = [];

    for (const teamDir of teamDirs) {
      try {
        const prefix = `${teamDir}/`;
        const teamEntries = entries.filter((e) => e.entryName.startsWith(prefix));

        const claudeMdEntry = teamEntries.find((e) => e.entryName === `${prefix}CLAUDE.md`);
        const claudeMdContent = claudeMdEntry ? claudeMdEntry.getData().toString("utf-8") : "";

        const parsed = parseName(claudeMdContent);
        const name = parsed ?? teamDir;
        const claudeMdPreview = parsePreview(claudeMdContent);
        const slug = await generateUniqueSlug(name);
        const targetDir = path.resolve(config.dataRoot, "teams", slug);

        await mkdir(targetDir, { recursive: true });

        for (const entry of teamEntries) {
          const unixAttrs = (entry.header.attr >>> 16) & 0xffff;
          if ((unixAttrs & SYMLINK_FLAG_CONST) === SYMLINK_FLAG_CONST) {
            continue;
          }

          const entryPath = entry.entryName.slice(prefix.length);
          if (!entryPath) continue;

          if (entry.isDirectory) {
            await mkdir(path.join(targetDir, entryPath), { recursive: true });
          } else {
            const fullPath = path.join(targetDir, entryPath);
            await mkdir(path.dirname(fullPath), { recursive: true });
            await writeFile(fullPath, entry.getData());
          }
        }

        const agentCount = await countAgents(targetDir);
        const entrySkill = await detectEntrySkill(targetDir);
        const claudeAssets = await detectClaudeAssets(targetDir);

        const team = await TeamModel.create({
          name,
          slug,
          source: "zip",
          sourceMeta: { originalName: `${originalName}/${teamDir}` },
          fsPath: targetDir,
          claudeMdPreview,
          agentCount,
          entrySkill,
          claudeAssets,
        });

        imported.push(team as unknown as Team);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push({ name: teamDir, error: message });
      }
    }

    if (imported.length === 0) {
      throw new ServiceError(
        "INVALID_ZIP",
        `No teams imported. Errors: ${errors.map((e) => `${e.name}: ${e.error}`).join("; ")}`,
      );
    }

    return { imported, errors };
  }

  /**
   * Create a team by cloning a Git repository via HTTPS.
   *
   * @param gitUrl - HTTPS Git URL to clone
   * @param customName - Optional custom team name
   * @returns The created Team document
   * @throws ServiceError with code GIT_CLONE_FAILED if clone or validation fails
   */
  static async createFromGit(
    gitUrl: string,
    customName?: string,
  ): Promise<Team> {
    if (!gitUrl.startsWith("https://")) {
      throw new ServiceError(
        "GIT_CLONE_FAILED",
        "Only HTTPS URLs supported",
      );
    }

    // Extract repo name from URL for temp dir naming
    const urlParts = gitUrl.replace(/\.git$/, "").split("/");
    const repoName = urlParts[urlParts.length - 1] || "repo";

    const tempDir = path.resolve(
      config.dataRoot,
      "teams",
      `_tmp_${Date.now()}`,
    );

    try {
      const git = simpleGit();
      await git.clone(gitUrl, tempDir, ["--depth", "1"]);

      // Check if CLAUDE.md exists
      const claudeMdPath = path.join(tempDir, "CLAUDE.md");
      try {
        await access(claudeMdPath);
      } catch {
        await rm(tempDir, { recursive: true, force: true });
        throw new ServiceError(
          "GIT_CLONE_FAILED",
          "Repository does not contain CLAUDE.md",
        );
      }

      // Read CLAUDE.md
      const claudeMdContent = await readFile(claudeMdPath, "utf-8");

      // Determine name
      let name: string;
      if (customName) {
        name = customName;
      } else {
        const parsed = parseName(claudeMdContent);
        name = parsed ?? repoName;
      }

      const claudeMdPreview = parsePreview(claudeMdContent);
      const slug = await generateUniqueSlug(name);
      const finalDir = path.resolve(config.dataRoot, "teams", slug);

      // Rename temp dir to final slug-based dir
      await rename(tempDir, finalDir);

      const agentCount = await countAgents(finalDir);
      const entrySkill = await detectEntrySkill(finalDir);
      const claudeAssets = await detectClaudeAssets(finalDir);

      const team = await TeamModel.create({
        name,
        slug,
        source: "git",
        sourceMeta: { gitUrl },
        fsPath: finalDir,
        claudeMdPreview,
        agentCount,
        entrySkill,
        claudeAssets,
      });

      return team as unknown as Team;
    } catch (err) {
      if (err instanceof ServiceError) {
        throw err;
      }
      // Cleanup temp dir on unexpected errors
      try {
        await rm(tempDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors
      }
      const message = err instanceof Error ? err.message : String(err);
      throw new ServiceError("GIT_CLONE_FAILED", message);
    }
  }

  /**
   * Create a team from a local directory path via symlink.
   *
   * @param localPath - Absolute path to the local team directory
   * @param customName - Optional custom team name
   * @returns The created Team document
   * @throws ServiceError with code LOCAL_PATH_INVALID if path validation fails
   */
  static async createFromLocal(
    localPath: string,
    customName?: string,
  ): Promise<Team> {
    // Validate path is absolute
    if (!path.isAbsolute(localPath)) {
      throw new ServiceError("LOCAL_PATH_INVALID", "Path must be absolute");
    }

    // Check path exists
    let pathStat;
    try {
      pathStat = await stat(localPath);
    } catch {
      throw new ServiceError(
        "LOCAL_PATH_INVALID",
        "Path does not exist",
      );
    }

    // Check is directory
    if (!pathStat.isDirectory()) {
      throw new ServiceError(
        "LOCAL_PATH_INVALID",
        "Path is not a directory",
      );
    }

    // Check CLAUDE.md exists
    const claudeMdPath = path.join(localPath, "CLAUDE.md");
    try {
      await access(claudeMdPath);
    } catch {
      throw new ServiceError(
        "LOCAL_PATH_INVALID",
        "Directory does not contain CLAUDE.md",
      );
    }

    // Read CLAUDE.md
    const claudeMdContent = await readFile(claudeMdPath, "utf-8");

    // Determine name
    let name: string;
    if (customName) {
      name = customName;
    } else {
      const parsed = parseName(claudeMdContent);
      name = parsed ?? path.basename(localPath);
    }

    const claudeMdPreview = parsePreview(claudeMdContent);
    const slug = await generateUniqueSlug(name);
    const symlinkPath = path.resolve(config.dataRoot, "teams", slug);

    // Create symlink
    await symlink(localPath, symlinkPath);

    const agentCount = await countAgents(localPath);
    const entrySkill = await detectEntrySkill(localPath);
    const claudeAssets = await detectClaudeAssets(localPath);

    const team = await TeamModel.create({
      name,
      slug,
      source: "local",
      sourceMeta: { localPath },
      fsPath: symlinkPath,
      claudeMdPreview,
      agentCount,
      entrySkill,
      claudeAssets,
    });

    return team as unknown as Team;
  }

  /**
   * Batch import teams from a parent directory.
   * Scans for subdirectories containing CLAUDE.md and imports each as a team.
   *
   * @param parentPath - Absolute path to parent directory containing team subdirs
   * @returns Results with imported teams and any errors per subdirectory
   */
  static async batchImportLocal(
    parentPath: string,
  ): Promise<{ imported: Team[]; errors: { name: string; error: string }[] }> {
    if (!path.isAbsolute(parentPath)) {
      throw new ServiceError("LOCAL_PATH_INVALID", "Path must be absolute");
    }

    let pathStat;
    try {
      pathStat = await stat(parentPath);
    } catch {
      throw new ServiceError("LOCAL_PATH_INVALID", "Path does not exist");
    }

    if (!pathStat.isDirectory()) {
      throw new ServiceError("LOCAL_PATH_INVALID", "Path is not a directory");
    }

    const entries = await readdir(parentPath, { withFileTypes: true });
    const subdirs = entries.filter((e) => e.isDirectory());

    if (subdirs.length === 0) {
      throw new ServiceError("LOCAL_PATH_INVALID", "Directory contains no subdirectories");
    }

    const imported: Team[] = [];
    const errors: { name: string; error: string }[] = [];

    for (const subdir of subdirs) {
      const subdirPath = path.join(parentPath, subdir.name);
      try {
        const team = await TeamService.createFromLocal(subdirPath);
        imported.push(team);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push({ name: subdir.name, error: message });
      }
    }

    if (imported.length === 0) {
      throw new ServiceError(
        "LOCAL_PATH_INVALID",
        `No valid teams found. Errors: ${errors.map((e) => `${e.name}: ${e.error}`).join("; ")}`,
      );
    }

    return { imported, errors };
  }

  /**
   * Get all teams sorted by creation date (newest first).
   *
   * @returns Array of Team documents
   */
  static async getAll(): Promise<Team[]> {
    return TeamModel.find().sort({ createdAt: -1 }).lean().exec();
  }

  /**
   * Get a team by ID with full CLAUDE.md content from the filesystem.
   *
   * @param teamId - MongoDB ObjectId string
   * @returns Team document with claudeMdFull field
   * @throws ServiceError with code TEAM_NOT_FOUND if team does not exist
   */
  static async getById(
    teamId: string,
  ): Promise<Team & { claudeMdFull: string }> {
    const team = await TeamModel.findById(teamId).lean().exec();
    if (!team) {
      throw new ServiceError("TEAM_NOT_FOUND", "Team not found", 404);
    }

    let claudeMdFull = "";
    try {
      claudeMdFull = await readFile(
        path.join(team.fsPath, "CLAUDE.md"),
        "utf-8",
      );
    } catch {
      // CLAUDE.md missing on disk is acceptable — return empty string
    }

    // Backfill claudeAssets when the field is missing OR cached as empty.
    // Empty-object cache happens when a team was imported before .claude/ was
    // populated on disk; the previous `if (!claudeAssets)` check missed this
    // because `{agents:[], skills:[], rules:[]}` is truthy.
    let claudeAssets = team.claudeAssets;
    const cacheIsEmpty =
      !claudeAssets ||
      (claudeAssets.agents.length === 0 &&
        claudeAssets.skills.length === 0 &&
        claudeAssets.rules.length === 0);
    if (cacheIsEmpty) {
      try {
        const fresh = await detectClaudeAssets(team.fsPath);
        if (fresh.agents.length || fresh.skills.length || fresh.rules.length) {
          claudeAssets = fresh;
          await TeamModel.findByIdAndUpdate(teamId, { $set: { claudeAssets: fresh } }).exec();
        } else if (!claudeAssets) {
          claudeAssets = fresh;
        }
      } catch (err) {
        logger.warn("claudeAssets backfill failed", { teamId, err });
      }
    }

    return { ...team, claudeAssets, claudeMdFull } as Team & { claudeMdFull: string };
  }

  /**
   * Read full content of one `.claude/` asset (agent / skill / rule).
   *
   * @throws ServiceError TEAM_NOT_FOUND when the team id is unknown
   * @throws ServiceError ASSET_NOT_FOUND when the file is missing or unreadable
   */
  static async getAsset(
    teamId: string,
    kind: ClaudeAssetKind,
    name: string,
  ): Promise<ClaudeAssetDetail> {
    const team = await TeamModel.findById(teamId).lean().exec();
    if (!team) {
      throw new ServiceError("TEAM_NOT_FOUND", "Team not found", 404);
    }
    const detail = await readClaudeAssetDetail(team.fsPath, kind, name);
    if (!detail) {
      throw new ServiceError("ASSET_NOT_FOUND", "Asset not found", 404);
    }
    return detail;
  }

  /**
   * Delete a team by ID, removing both the database record and filesystem artifacts.
   *
   * For "local" source teams, only the symlink is removed (not the original directory).
   * If filesystem cleanup fails, a warning is logged but the operation is still considered
   * successful since the database is the source of truth.
   *
   * @param teamId - MongoDB ObjectId string
   * @throws ServiceError with code TEAM_NOT_FOUND if team does not exist
   */
  static async deleteById(teamId: string): Promise<void> {
    const team = await TeamModel.findByIdAndDelete(teamId).lean().exec();
    if (!team) {
      throw new ServiceError("TEAM_NOT_FOUND", "Team not found", 404);
    }

    try {
      if (team.source === "local") {
        await unlink(team.fsPath);
      } else {
        await rm(team.fsPath, { recursive: true, force: true });
      }
    } catch (err) {
      logger.warn("Failed to remove team files", {
        slug: team.slug,
        fsPath: team.fsPath,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
