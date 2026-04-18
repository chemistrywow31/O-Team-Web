import * as nodePty from "node-pty";
import type { IPty } from "node-pty";
import fs from "fs";
import path from "path";
import treeKill from "tree-kill";
import { logger } from "../logger.js";

// strip-ansi is ESM-only; load dynamically and cache
let stripAnsiCache: ((text: string) => string) | null = null;

async function getStripAnsi(): Promise<(text: string) => string> {
  if (!stripAnsiCache) {
    const mod = await import("strip-ansi");
    stripAnsiCache = mod.default;
  }
  return stripAnsiCache;
}

/**
 * Wrap tree-kill in a Promise. Catches errors (e.g., process already dead)
 * and logs a warning rather than throwing.
 *
 * @param pid - Process ID to kill
 * @param signal - Signal to send (e.g., "SIGTERM", "SIGKILL")
 */
function killTree(pid: number, signal: string): Promise<void> {
  return new Promise<void>((resolve) => {
    treeKill(pid, signal, (err?: Error) => {
      if (err) {
        logger.warn("tree-kill error (process may already be dead)", {
          pid,
          signal,
          error: err.message,
        });
      }
      resolve();
    });
  });
}

/** Session tracking for an active PTY process. */
export interface PTYSession {
  pty: IPty;
  nodeId: string;
  runId: string;
  rawLogStream: fs.WriteStream;
  cleanLogStream: fs.WriteStream;
  buffer: string;
  flushTimer: ReturnType<typeof setInterval> | null;
  closed: boolean;
  timeoutTimer: ReturnType<typeof setTimeout> | null;
  killGraceTimer: ReturnType<typeof setTimeout> | null;
}

/** Configuration for spawning a PTY process. */
export interface PTYSpawnConfig {
  runId: string;
  nodeId: string;
  command: string;
  workingDir: string;
  workspaceRoot: string;
  envOverrides: Record<string, string>;
  rawLogPath: string;
  cleanLogPath: string;
  onOutput: (data: string) => void;
  onExit: (exitCode: number) => void;
}

const BATCH_FLUSH_MS = 80;

/**
 * Manages PTY (pseudo-terminal) processes for workflow node execution.
 * Handles spawning, output batching, dual-track logging, timeout, and cleanup.
 * Uses tree-kill for process tree termination.
 */
export class PTYManager {
  private sessions: Map<string, PTYSession> = new Map();

  /**
   * Spawn a PTY process for a workflow node.
   *
   * @param config - PTY spawn configuration
   */
  spawn(config: PTYSpawnConfig): void {
    const shell = process.env.SHELL || "/bin/bash";
    const cwd = path.resolve(config.workspaceRoot, config.workingDir || ".");

    // Ensure cwd exists
    fs.mkdirSync(cwd, { recursive: true });

    // Ensure log directory exists
    const logDir = path.dirname(config.rawLogPath);
    fs.mkdirSync(logDir, { recursive: true });

    // Open log streams in append mode
    const rawLogStream = fs.createWriteStream(config.rawLogPath, { flags: "a" });
    const cleanLogStream = fs.createWriteStream(config.cleanLogPath, { flags: "a" });

    // Spawn PTY
    const pty = nodePty.spawn(shell, ["-c", config.command], {
      name: "xterm-256color",
      cols: 220,
      rows: 50,
      cwd,
      env: {
        ...process.env,
        ...config.envOverrides,
        ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || "",
        FORCE_COLOR: "1",
      } as Record<string, string>,
    });

    const sessionKey = `${config.runId}:${config.nodeId}`;
    const session: PTYSession = {
      pty,
      nodeId: config.nodeId,
      runId: config.runId,
      rawLogStream,
      cleanLogStream,
      buffer: "",
      flushTimer: null,
      closed: false,
      timeoutTimer: null,
      killGraceTimer: null,
    };

    this.sessions.set(sessionKey, session);

    logger.info("PTY spawned", {
      runId: config.runId,
      nodeId: config.nodeId,
      command: config.command,
      cwd,
      pid: pty.pid,
    });

    // Load strip-ansi eagerly
    const stripAnsiPromise = getStripAnsi();

    // Handle PTY data
    pty.onData((data: string) => {
      session.buffer += data;
      rawLogStream.write(data);

      // Write clean data asynchronously (guard against write-after-end)
      void stripAnsiPromise.then((stripAnsi) => {
        if (!session.closed) {
          cleanLogStream.write(stripAnsi(data));
        }
      });
    });

    // Set up 80ms batch flush
    session.flushTimer = setInterval(() => {
      if (session.buffer.length > 0) {
        config.onOutput(session.buffer);
        session.buffer = "";
      }
    }, BATCH_FLUSH_MS);

    // Handle PTY exit
    pty.onExit(({ exitCode }: { exitCode: number }) => {
      logger.info("PTY exited", {
        runId: config.runId,
        nodeId: config.nodeId,
        exitCode,
      });

      // Flush remaining buffer
      if (session.buffer.length > 0) {
        config.onOutput(session.buffer);
        session.buffer = "";
      }

      // Clear flush timer
      if (session.flushTimer !== null) {
        clearInterval(session.flushTimer);
        session.flushTimer = null;
      }

      // Clear timeout timer if active
      if (session.timeoutTimer !== null) {
        clearTimeout(session.timeoutTimer);
        session.timeoutTimer = null;
      }

      // Clear kill grace timer if active (process exited before SIGKILL needed)
      if (session.killGraceTimer !== null) {
        clearTimeout(session.killGraceTimer);
        session.killGraceTimer = null;
      }

      // Mark session as closed to prevent write-after-end from async strip-ansi
      session.closed = true;

      // Close log streams
      rawLogStream.end();
      cleanLogStream.end();

      // Remove from sessions
      this.sessions.delete(sessionKey);

      // Notify caller
      config.onExit(exitCode);
    });
  }

  /**
   * Start a timeout timer for a node. When the timer fires, the onTimeout
   * callback is invoked. If timeoutSeconds <= 0, no timer is started (infinite wait).
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param timeoutSeconds - Timeout duration in seconds (0 = no timeout)
   * @param onTimeout - Callback invoked when timeout fires
   */
  startTimeout(
    runId: string,
    nodeId: string,
    timeoutSeconds: number,
    onTimeout: () => void,
  ): void {
    if (timeoutSeconds <= 0) {
      return;
    }

    const sessionKey = `${runId}:${nodeId}`;
    const session = this.sessions.get(sessionKey);
    if (session) {
      session.timeoutTimer = setTimeout(() => {
        onTimeout();
      }, timeoutSeconds * 1000);
    }
  }

  /**
   * Clear an active timeout timer for a node.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   */
  clearTimeoutTimer(runId: string, nodeId: string): void {
    const sessionKey = `${runId}:${nodeId}`;
    const session = this.sessions.get(sessionKey);
    if (session && session.timeoutTimer !== null) {
      clearTimeout(session.timeoutTimer);
      session.timeoutTimer = null;
    }
  }

  /**
   * Kill a running PTY process by runId and nodeId using tree-kill.
   * Cleanup is handled by the onExit handler.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param signal - Signal to send (default: "SIGTERM")
   */
  async kill(runId: string, nodeId: string, signal?: string): Promise<void> {
    const sessionKey = `${runId}:${nodeId}`;
    const session = this.sessions.get(sessionKey);
    if (session) {
      logger.info("Killing PTY via tree-kill", { runId, nodeId, signal: signal || "SIGTERM" });

      // Clear timeout timer if active
      if (session.timeoutTimer !== null) {
        clearTimeout(session.timeoutTimer);
        session.timeoutTimer = null;
      }

      await killTree(session.pty.pid, signal || "SIGTERM");
    }
  }

  /**
   * Two-phase graceful termination: SIGTERM via tree-kill, then SIGKILL
   * after a 5-second grace period if the process has not exited.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   */
  async killWithGrace(runId: string, nodeId: string): Promise<void> {
    const sessionKey = `${runId}:${nodeId}`;
    const session = this.sessions.get(sessionKey);
    if (!session) {
      return;
    }

    logger.info("Killing PTY with grace period", { runId, nodeId });

    // Clear timeout timer if active
    if (session.timeoutTimer !== null) {
      clearTimeout(session.timeoutTimer);
      session.timeoutTimer = null;
    }

    const pid = session.pty.pid;

    // Phase 1: SIGTERM
    await killTree(pid, "SIGTERM");

    // Phase 2: SIGKILL after 5s grace period
    session.killGraceTimer = setTimeout(() => {
      void killTree(pid, "SIGKILL");
    }, 5000);
  }

  /**
   * Get an active PTY session.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @returns The PTY session or undefined
   */
  getSession(runId: string, nodeId: string): PTYSession | undefined {
    return this.sessions.get(`${runId}:${nodeId}`);
  }
}

/** Singleton PTYManager instance. */
export const ptyManager = new PTYManager();
