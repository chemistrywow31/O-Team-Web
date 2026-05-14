/**
 * Context relay module for managing file-based context between pipeline nodes.
 *
 * Each run gets a run-scoped subdirectory (`<workingDir>/<runId>/`) to avoid
 * race conditions when multiple runs share the same team working directory.
 *
 * Lifecycle:
 * 1. setupContext: Create `<workingDir>/<runId>/` before node spawn
 * 2. relayOutput: Copy `<fromDir>/<runId>/output.md` → `<toDir>/<runId>/input.md`
 *
 * Files are intentionally NOT cleaned up — they remain in the run-scoped
 * directory as a persistent record of the run's context flow.
 */

import { mkdir, copyFile, stat } from "fs/promises";
import path from "path";
import { logger } from "../logger.js";

/**
 * Creates the run-scoped context directory in a node's working directory.
 *
 * @param workingDir - The node's working directory (team fsPath)
 * @param runId - The run ID, used as subdirectory name for isolation
 */
export async function setupContext(workingDir: string, runId: string): Promise<void> {
  const contextDir = path.join(workingDir, runId);
  await mkdir(contextDir, { recursive: true });
}

/**
 * Checks whether a completed node produced `output.md` in its run-scoped dir.
 *
 * @param workingDir - The node's working directory (team fsPath)
 * @param runId - The run ID
 * @returns true if output.md exists, false otherwise
 */
export async function verifyOutputExists(
  workingDir: string,
  runId: string,
): Promise<boolean> {
  const outputPath = path.join(workingDir, runId, "output.md");
  try {
    await stat(outputPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Copies output.md from a completed node's run-scoped directory to the next
 * node's run-scoped input.md. Returns false gracefully when output.md does not exist.
 *
 * @param fromWorkingDir - The completed node's working directory
 * @param toWorkingDir - The next node's working directory
 * @param runId - The run ID for directory scoping
 * @returns true if context was relayed, false if no output.md found
 */
export async function relayOutput(
  fromWorkingDir: string,
  toWorkingDir: string,
  runId: string,
): Promise<boolean> {
  const outputPath = path.join(fromWorkingDir, runId, "output.md");

  try {
    await stat(outputPath);
  } catch {
    logger.info("No output.md found, skipping context relay", { fromWorkingDir, runId });
    return false;
  }

  const toContextDir = path.join(toWorkingDir, runId);
  await mkdir(toContextDir, { recursive: true });
  await copyFile(outputPath, path.join(toContextDir, "input.md"));
  logger.info("Context relayed", { fromWorkingDir, toWorkingDir, runId });
  return true;
}
