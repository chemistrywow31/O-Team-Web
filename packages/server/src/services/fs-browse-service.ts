import fs from "fs/promises";
import path from "path";
import os from "os";
import type { FsBrowseEntry, FsBrowseResponse } from "@o-team/shared";
import { ServiceError } from "../utils/service-error.js";
import { logger } from "../logger.js";

/**
 * Service for browsing the local filesystem.
 *
 * Provides directory listing with path traversal protection,
 * symlink resolution, and hasChildren hints for lazy-loading UI.
 */
export class FsBrowseService {
  /**
   * List subdirectories within a target path.
   *
   * @param targetPath - Absolute path to list. Defaults to user's home directory.
   * @returns FsBrowseResponse with currentPath and directory entries.
   * @throws ServiceError INVALID_PATH if path contains traversal segments or does not exist.
   * @throws ServiceError NOT_A_DIRECTORY if path is not a directory.
   * @throws ServiceError PERMISSION_DENIED if path cannot be read.
   */
  static async listDirectories(targetPath?: string): Promise<FsBrowseResponse> {
    const raw = targetPath && targetPath.length > 0 ? targetPath : os.homedir();

    // Path traversal check: reject if any segment is ".."
    const segments = raw.split(/[\\/]/);
    if (segments.includes("..")) {
      throw new ServiceError("INVALID_PATH", "Path contains traversal segments", 400);
    }

    const resolvedPath = path.resolve(raw);
    logger.debug("fs-browse: listing directories", { resolvedPath });

    // Stat the resolved path
    let stat;
    try {
      stat = await fs.stat(resolvedPath);
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "EACCES") {
        throw new ServiceError("PERMISSION_DENIED", "Cannot read directory", 403);
      }
      throw new ServiceError("INVALID_PATH", "Path does not exist", 400);
    }

    if (!stat.isDirectory()) {
      throw new ServiceError("NOT_A_DIRECTORY", "Path is not a directory", 400);
    }

    // Read directory entries
    let dirents;
    try {
      dirents = await fs.readdir(resolvedPath, { withFileTypes: true });
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "EACCES") {
        throw new ServiceError("PERMISSION_DENIED", "Cannot read directory", 403);
      }
      throw err;
    }

    // Filter to directories only (including symlinks pointing to directories)
    const dirEntries: { name: string; fullPath: string }[] = [];

    for (const dirent of dirents) {
      const childPath = path.join(resolvedPath, dirent.name);

      if (dirent.isDirectory()) {
        dirEntries.push({ name: dirent.name, fullPath: childPath });
      } else if (dirent.isSymbolicLink()) {
        try {
          const linkStat = await fs.stat(childPath);
          if (linkStat.isDirectory()) {
            dirEntries.push({ name: dirent.name, fullPath: childPath });
          }
        } catch {
          // Broken symlink or permission error — skip
        }
      }
    }

    // Determine hasChildren for each directory entry
    const entries: FsBrowseEntry[] = await Promise.all(
      dirEntries.map(async ({ name, fullPath }) => {
        let hasChildren = false;
        try {
          const children = await fs.readdir(fullPath, { withFileTypes: true });
          hasChildren = children.some((c) => c.isDirectory() || c.isSymbolicLink());
        } catch {
          // Permission error — default to false
          hasChildren = false;
        }
        return { name, path: fullPath, hasChildren };
      }),
    );

    // Sort: visible (not starting with ".") first, then hidden, each group case-insensitive
    const visible = entries.filter((e) => !e.name.startsWith("."));
    const hidden = entries.filter((e) => e.name.startsWith("."));

    const caseInsensitiveSort = (a: FsBrowseEntry, b: FsBrowseEntry): number =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

    visible.sort(caseInsensitiveSort);
    hidden.sort(caseInsensitiveSort);

    return {
      currentPath: resolvedPath,
      entries: [...visible, ...hidden],
    };
  }
}
