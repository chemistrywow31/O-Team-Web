import * as nodePty from "node-pty";
import type { IPty } from "node-pty";
import treeKill from "tree-kill";
import { logger } from "../logger.js";

const BATCH_FLUSH_MS = 80;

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
        logger.warn("chat-pty tree-kill error (process may already be dead)", {
          pid,
          signal,
          error: err.message,
        });
      }
      resolve();
    });
  });
}

/** Session tracking for an active chat PTY process. */
export interface ChatPtySession {
  pty: IPty;
  nodeId: string;
  runId: string;
  buffer: string;
  lineBuffer: string;
  flushTimer: ReturnType<typeof setInterval> | null;
  closed: boolean;
  killGraceTimer: ReturnType<typeof setTimeout> | null;
}

/** Configuration for spawning a chat PTY process. */
export interface ChatPtySpawnConfig {
  runId: string;
  nodeId: string;
  command: string;
  workspacePath: string;
  envOverrides: Record<string, string>;
  onOutput: (data: string) => void;
  onLine?: (line: string) => void;
  onExit: (exitCode: number) => void;
}

/**
 * Manages chat PTY (pseudo-terminal) processes for interactive chat sessions
 * during PAUSED_FOR_REVIEW state. Intentionally separate from PTYManager to
 * avoid coupling: chat PTY has no log streams, no timeout timer, and a
 * different lifecycle.
 */
export class ChatPtyManager {
  private sessions: Map<string, ChatPtySession> = new Map();

  /**
   * Spawn a chat PTY process for a paused node.
   *
   * @param config - Chat PTY spawn configuration
   */
  spawnChat(config: ChatPtySpawnConfig): void {
    const shell = process.env.SHELL || "/bin/bash";

    const pty = nodePty.spawn(shell, ["-c", config.command], {
      name: "xterm-256color",
      cols: 220,
      rows: 50,
      cwd: config.workspacePath,
      env: {
        ...process.env,
        ...config.envOverrides,
        ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || "",
        FORCE_COLOR: "1",
      } as Record<string, string>,
    });

    const sessionKey = `${config.runId}:${config.nodeId}`;
    const session: ChatPtySession = {
      pty,
      nodeId: config.nodeId,
      runId: config.runId,
      buffer: "",
      lineBuffer: "",
      flushTimer: null,
      closed: false,
      killGraceTimer: null,
    };

    this.sessions.set(sessionKey, session);

    logger.info("Chat PTY spawned", {
      runId: config.runId,
      nodeId: config.nodeId,
      command: config.command,
      cwd: config.workspacePath,
      pid: pty.pid,
    });

    // Handle PTY data — accumulate into buffer + line-buffer for JSON parsing
    pty.onData((data: string) => {
      session.buffer += data;

      // Line-buffered mode: split on newlines, emit complete lines via onLine
      if (config.onLine) {
        session.lineBuffer += data;
        const lines = session.lineBuffer.split("\n");
        // Keep the last (possibly incomplete) fragment
        session.lineBuffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.length > 0) {
            config.onLine(trimmed);
          }
        }
      }
    });

    // Set up 80ms batch flush (independent from main PTY buffer)
    session.flushTimer = setInterval(() => {
      if (session.buffer.length > 0) {
        config.onOutput(session.buffer);
        session.buffer = "";
      }
    }, BATCH_FLUSH_MS);

    // Handle PTY exit
    pty.onExit(({ exitCode }: { exitCode: number }) => {
      logger.info("Chat PTY exited", {
        runId: config.runId,
        nodeId: config.nodeId,
        exitCode,
      });

      // Flush remaining output buffer
      if (session.buffer.length > 0) {
        config.onOutput(session.buffer);
        session.buffer = "";
      }

      // Flush remaining line buffer
      if (config.onLine && session.lineBuffer.trim().length > 0) {
        config.onLine(session.lineBuffer.trim());
        session.lineBuffer = "";
      }

      // Clear flush timer
      if (session.flushTimer !== null) {
        clearInterval(session.flushTimer);
        session.flushTimer = null;
      }

      // Clear kill grace timer if active (process exited before SIGKILL needed)
      if (session.killGraceTimer !== null) {
        clearTimeout(session.killGraceTimer);
        session.killGraceTimer = null;
      }

      // Mark session as closed
      session.closed = true;

      // Remove from sessions
      this.sessions.delete(sessionKey);

      // Notify caller
      config.onExit(exitCode);
    });
  }

  /**
   * Write a message to the chat PTY stdin with a trailing newline.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param message - The message to write
   * @throws Error if no active chat session exists for the given run/node
   */
  writeChat(runId: string, nodeId: string, message: string): void {
    const sessionKey = `${runId}:${nodeId}`;
    const session = this.sessions.get(sessionKey);
    if (!session) {
      throw new Error("No active chat session");
    }
    session.pty.write(message + "\n");
  }

  /**
   * Two-phase graceful termination of a chat PTY: SIGTERM via tree-kill,
   * then SIGKILL after a 5-second grace period if the process has not exited.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   */
  async killChat(runId: string, nodeId: string): Promise<void> {
    const sessionKey = `${runId}:${nodeId}`;
    const session = this.sessions.get(sessionKey);
    if (!session) {
      return;
    }

    logger.info("Killing chat PTY with grace period", { runId, nodeId });

    const pid = session.pty.pid;

    // Phase 1: SIGTERM
    await killTree(pid, "SIGTERM");

    // Phase 2: SIGKILL after 5s grace period
    session.killGraceTimer = setTimeout(() => {
      void killTree(pid, "SIGKILL");
    }, 5000);
  }

  /**
   * Get an active chat PTY session.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @returns The chat PTY session or undefined
   */
  getSession(runId: string, nodeId: string): ChatPtySession | undefined {
    return this.sessions.get(`${runId}:${nodeId}`);
  }

  /**
   * Check if an active chat PTY session exists.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @returns True if a session exists
   */
  hasSession(runId: string, nodeId: string): boolean {
    return this.sessions.has(`${runId}:${nodeId}`);
  }
}

/** Singleton ChatPtyManager instance. */
export const chatPtyManager = new ChatPtyManager();
