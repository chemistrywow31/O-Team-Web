import { watch, type FSWatcher, stat } from "fs";
import path from "path";
import { getIO } from "../socket/index.js";
import { logger } from "../logger.js";

/**
 * Monitors workspace directories during run execution using fs.watch.
 * Emits debounced workspace:change Socket.IO events when files change.
 *
 * Lifecycle:
 * - startWatching(runId, workspaceRoot): begins recursive monitoring
 * - stopWatching(runId): stops monitoring for a specific run
 * - stopAll(): cleans up all watchers (server shutdown)
 */
export class WorkspaceWatcher {
  private watchers: Map<string, FSWatcher> = new Map();
  private debounceTimers: Map<string, NodeJS.Timeout> = new Map();
  private readonly DEBOUNCE_MS = 200;

  /**
   * Start monitoring a workspace directory for file changes.
   * Idempotent: calling with an already-watched runId is a no-op.
   *
   * @param runId - The run ID to associate with this watcher
   * @param workspaceRoot - Absolute path to the workspace directory to watch
   */
  startWatching(runId: string, workspaceRoot: string): void {
    if (this.watchers.has(runId)) {
      logger.debug("Watcher already active, skipping", { runId });
      return;
    }

    try {
      const fsWatcher = watch(workspaceRoot, { recursive: true }, (eventType, filename) => {
        if (!filename) return;

        // Skip noise directories
        if (filename.includes("node_modules") || filename.includes(".git")) {
          return;
        }

        // Debounce per runId:filename
        const debounceKey = `${runId}:${filename}`;
        const existing = this.debounceTimers.get(debounceKey);
        if (existing) {
          clearTimeout(existing);
        }

        const timer = setTimeout(() => {
          this.debounceTimers.delete(debounceKey);

          // Determine changeType by checking if the file still exists
          const fullPath = path.join(workspaceRoot, filename);
          stat(fullPath, (err) => {
            let changeType: "add" | "change" | "unlink";
            if (err && (err as NodeJS.ErrnoException).code === "ENOENT") {
              changeType = "unlink";
            } else if (err) {
              // Unknown error, default to change
              changeType = "change";
            } else {
              // File exists: could be new or modified, use "change" as general indicator
              // On macOS fs.watch fires "rename" for both add and delete
              changeType = eventType === "rename" ? "add" : "change";
            }

            try {
              const io = getIO();
              io.to(`run:${runId}`).emit("workspace:change", {
                event: "workspace:change",
                runId,
                path: filename,
                changeType,
              });
            } catch (emitErr) {
              logger.error("Failed to emit workspace:change", {
                runId,
                filename,
                error: (emitErr as Error).message,
              });
            }
          });
        }, this.DEBOUNCE_MS);

        this.debounceTimers.set(debounceKey, timer);
      });

      fsWatcher.on("error", (err) => {
        logger.error("Workspace watcher error", {
          runId,
          error: err.message,
        });
        this.stopWatching(runId);
      });

      this.watchers.set(runId, fsWatcher);
      logger.info("Workspace watcher started", { runId, workspaceRoot });
    } catch (err) {
      logger.error("Failed to start workspace watcher", {
        runId,
        workspaceRoot,
        error: (err as Error).message,
      });
    }
  }

  /**
   * Stop monitoring a workspace directory for a specific run.
   * Safe to call with unknown runIds (no-op).
   *
   * @param runId - The run ID to stop watching
   */
  stopWatching(runId: string): void {
    const fsWatcher = this.watchers.get(runId);
    if (fsWatcher) {
      fsWatcher.close();
      this.watchers.delete(runId);
      logger.info("Workspace watcher stopped", { runId });
    }

    // Clear all debounce timers for this run
    for (const [key, timer] of this.debounceTimers) {
      if (key.startsWith(`${runId}:`)) {
        clearTimeout(timer);
        this.debounceTimers.delete(key);
      }
    }
  }

  /**
   * Stop all active watchers. Called during server shutdown for graceful cleanup.
   */
  stopAll(): void {
    for (const [runId, fsWatcher] of this.watchers) {
      fsWatcher.close();
      logger.info("Workspace watcher stopped (stopAll)", { runId });
    }
    this.watchers.clear();

    for (const [, timer] of this.debounceTimers) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();
  }
}

/** Singleton workspace watcher instance. */
export const workspaceWatcher = new WorkspaceWatcher();
