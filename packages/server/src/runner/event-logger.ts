import fs from "fs";
import path from "path";
import { logger } from "../logger.js";

/**
 * Structured event entry written to the JSONL event log.
 *
 * Every raw JSON line from `claude -p --output-format stream-json --verbose`
 * is recorded here, along with how our parser classified it.
 * This enables future event type expansion without losing data.
 */
export interface EventLogEntry {
  /** ISO timestamp of when the event was received */
  ts: string;
  /** Run ID */
  runId: string;
  /** Node ID */
  nodeId: string;
  /** How our parser classified this event */
  parsed: "text" | "tool_use" | "complete" | "system" | "unknown" | "parse_error";
  /** The original raw JSON object from stdout (or raw string on parse error) */
  raw: unknown;
  /** Extracted fields for quick scanning (tool name, text preview, etc.) */
  summary?: Record<string, unknown>;
}

/**
 * EventLogger writes all stream-json events to a JSONL file per node.
 *
 * Purpose: capture the full event stream so we can identify new event types
 * and extend the parser without losing any data. Each line is a self-contained
 * JSON object that can be grepped, piped to jq, or loaded for analysis.
 *
 * Log file path: `{logDir}/{nodeId}.events.jsonl`
 *
 * Usage:
 * ```
 * const eventLog = new EventLogger(logDir, runId, nodeId);
 * // In onLine callback:
 * eventLog.log(rawLine);
 * // When done:
 * eventLog.close();
 * ```
 */
export class EventLogger {
  private stream: fs.WriteStream;
  private runId: string;
  private nodeId: string;

  constructor(logDir: string, runId: string, nodeId: string) {
    this.runId = runId;
    this.nodeId = nodeId;

    fs.mkdirSync(logDir, { recursive: true });
    const filePath = path.join(logDir, `${nodeId}.events.jsonl`);
    this.stream = fs.createWriteStream(filePath, { flags: "a" });

    logger.debug("EventLogger opened", { runId, nodeId, path: filePath });
  }

  /**
   * Log a raw stdout line from the stream-json output.
   * Attempts to parse it as JSON and classify the event type.
   *
   * @param rawLine - A single line of stdout from the claude CLI
   */
  log(rawLine: string): void {
    let parsed: Record<string, unknown> | null = null;
    let classification: EventLogEntry["parsed"] = "unknown";
    let summary: Record<string, unknown> | undefined;

    try {
      parsed = JSON.parse(rawLine) as Record<string, unknown>;
    } catch {
      // Not valid JSON — log as parse error
      const entry: EventLogEntry = {
        ts: new Date().toISOString(),
        runId: this.runId,
        nodeId: this.nodeId,
        parsed: "parse_error",
        raw: rawLine,
      };
      this.writeLine(entry);
      return;
    }

    const type = parsed.type as string | undefined;

    if (type === "system") {
      classification = "system";
      summary = {
        subtype: parsed.subtype,
        ...(parsed.session_id ? { sessionId: parsed.session_id } : {}),
      };
    } else if (type === "assistant") {
      const message = parsed.message as { content?: unknown[] } | undefined;
      const content = message?.content;
      if (Array.isArray(content)) {
        for (const item of content) {
          const entry = item as Record<string, unknown>;
          if (entry.type === "tool_use") {
            classification = "tool_use";
            summary = {
              toolName: entry.name,
              toolId: entry.id,
              // Capture input keys for reference (not full content to keep log lean)
              inputKeys: entry.input ? Object.keys(entry.input as object) : [],
            };
          } else if (entry.type === "text") {
            classification = "text";
            const text = (entry.text as string) || "";
            summary = {
              length: text.length,
              preview: text.substring(0, 120),
            };
          } else {
            // Unknown content block type — capture for future reference
            classification = "unknown";
            summary = { contentType: entry.type };
          }
        }
      }
    } else if (type === "result") {
      classification = "complete";
      summary = {
        isError: parsed.is_error,
        durationMs: parsed.duration_ms,
        costUsd: parsed.cost_usd,
        numTurns: parsed.num_turns,
      };
    } else {
      // Unknown top-level type — log it for future discovery
      classification = "unknown";
      summary = { type };
    }

    const entry: EventLogEntry = {
      ts: new Date().toISOString(),
      runId: this.runId,
      nodeId: this.nodeId,
      parsed: classification,
      raw: parsed,
      ...(summary ? { summary } : {}),
    };

    this.writeLine(entry);
  }

  /** Close the write stream. */
  close(): void {
    this.stream.end();
  }

  private writeLine(entry: EventLogEntry): void {
    try {
      this.stream.write(JSON.stringify(entry) + "\n");
    } catch (err) {
      logger.error("EventLogger write failed", { error: err, runId: this.runId, nodeId: this.nodeId });
    }
  }
}
