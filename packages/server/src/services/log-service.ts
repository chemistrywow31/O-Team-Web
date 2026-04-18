import { open, stat, truncate } from "fs/promises";
import { logger } from "../logger.js";

/** Result of reading a log file segment. */
export interface LogReadResult {
  content: string;
  totalBytes: number;
  offset: number;
}

/**
 * Read log file content with offset/limit character-based pagination.
 *
 * @param logPath - Absolute path to the log file
 * @param offset - Byte offset to start reading from (default: 0)
 * @param limit - Maximum number of bytes to read (default: 10000)
 * @returns Log content, total file size, and offset used
 */
export async function readLog(
  logPath: string,
  offset = 0,
  limit = 10000,
): Promise<LogReadResult> {
  try {
    const fileStat = await stat(logPath);
    const totalBytes = fileStat.size;

    if (totalBytes === 0 || offset >= totalBytes) {
      return { content: "", totalBytes, offset };
    }

    const bytesToRead = Math.min(limit, totalBytes - offset);
    const buffer = Buffer.alloc(bytesToRead);

    const fh = await open(logPath, "r");
    try {
      await fh.read(buffer, 0, bytesToRead, offset);
    } finally {
      await fh.close();
    }

    return {
      content: buffer.toString("utf-8"),
      totalBytes,
      offset,
    };
  } catch (err: unknown) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === "ENOENT") {
      return { content: "", totalBytes: 0, offset: 0 };
    }
    throw err;
  }
}

/**
 * Truncate both raw and clean log files to 0 bytes.
 * Used before rerunning a node to clear stale log data.
 * Silently skips files that do not exist.
 *
 * @param rawLogPath - Path to the raw log file
 * @param cleanLogPath - Path to the clean log file
 */
export async function truncateNodeLogs(
  rawLogPath: string,
  cleanLogPath: string,
): Promise<void> {
  const truncateFile = async (filePath: string): Promise<void> => {
    try {
      await truncate(filePath, 0);
    } catch (err: unknown) {
      const error = err as NodeJS.ErrnoException;
      if (error.code !== "ENOENT") {
        throw err;
      }
      // File doesn't exist — skip silently
      logger.debug("Log file not found during truncate, skipping", { filePath });
    }
  };

  await Promise.all([truncateFile(rawLogPath), truncateFile(cleanLogPath)]);
}
