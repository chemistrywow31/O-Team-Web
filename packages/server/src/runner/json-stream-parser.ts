import type { ChatStreamMessage, ChatCompleteMessage, NodeErrorKind } from "@o-team/shared";

/**
 * Substrings the Claude CLI emits in the `result` payload when it stops
 * because the conversation exceeded the context window. The list is
 * intentionally permissive — different CLI versions and upstream model
 * providers phrase the failure slightly differently, and we'd rather
 * over-match and surface a friendly UI than miss a genuine overflow.
 * All comparisons are case-insensitive.
 */
const CONTEXT_OVERFLOW_SIGNALS = [
  "prompt is too long",
  "context length",
  "context_length_exceeded",
  "context window",
  "maximum context",
  "exceeded the maximum",
  "conversation is too long",
  "input is too long",
  "too many tokens",
  "token limit",
  "tokens exceed",
] as const;

/**
 * Classify a CLI-reported error message. Returns `"CONTEXT_OVERFLOW"` when the
 * text matches any of the overflow sentinels, otherwise `"GENERIC"`.
 */
export function classifyErrorMessage(raw: string): NodeErrorKind {
  if (!raw) return "GENERIC";
  const haystack = raw.toLowerCase();
  for (const needle of CONTEXT_OVERFLOW_SIGNALS) {
    if (haystack.includes(needle)) return "CONTEXT_OVERFLOW";
  }
  return "GENERIC";
}

/** Parsed system event for agent tracking. */
export interface ParsedAgentEvent {
  kind: "agent_spawn" | "agent_progress" | "agent_complete";
  taskId: string;
  toolUseId?: string;
  agentName?: string;
  agentType?: string;
  description?: string;
  lastTool?: string;
  tokenCount?: number;
  status?: string;
}

/**
 * Parses individual lines of stdout from `claude -p --output-format stream-json --verbose`.
 *
 * Each line is a JSON object. The parser filters out system/init events and
 * extracts assistant text, tool_use, and result events into typed messages.
 */
export class JsonStreamParser {
  /**
   * Parse a single stdout line into typed event(s).
   *
   * @param line - A single line of stdout from the claude CLI
   * @param runId - The current run ID
   * @param nodeId - The current node ID
   * @returns ChatStreamMessage, array of ChatStreamMessage, ChatCompleteMessage, or null
   */
  static parseLine(
    line: string,
    runId: string,
    nodeId: string,
  ): ChatStreamMessage | ChatStreamMessage[] | ChatCompleteMessage | null {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return null;
    }

    const type = parsed.type as string | undefined;

    // Filter out system/init events
    if (type === "system") {
      return null;
    }

    if (type === "assistant") {
      const message = parsed.message as { content?: unknown[] } | undefined;
      const content = message?.content;
      if (!Array.isArray(content) || content.length === 0) {
        return null;
      }

      const messages: ChatStreamMessage[] = [];
      for (const item of content) {
        const entry = item as Record<string, unknown>;
        if (entry.type === "text") {
          messages.push({
            runId,
            nodeId,
            contentType: "text",
            text: entry.text as string,
          });
        } else if (entry.type === "tool_use") {
          messages.push({
            runId,
            nodeId,
            contentType: "tool_use",
            toolName: entry.name as string,
            toolInput: entry.input as Record<string, unknown>,
          });
        }
      }

      if (messages.length === 0) {
        return null;
      }
      if (messages.length === 1) {
        return messages[0];
      }
      return messages;
    }

    if (type === "result") {
      const resultText = (parsed.result as string) ?? "";
      const isError = (parsed.is_error as boolean) ?? false;
      const complete: ChatCompleteMessage = {
        runId,
        nodeId,
        result: resultText,
        durationMs: (parsed.duration_ms as number) ?? 0,
        costUsd: (parsed.cost_usd as number) ?? 0,
        isError,
        numTurns: (parsed.num_turns as number) ?? 0,
      };
      if (isError) {
        complete.errorKind = classifyErrorMessage(resultText);
      }
      return complete;
    }

    // Unknown type
    return null;
  }

  /**
   * Parse a single stdout line for agent lifecycle events.
   *
   * Extracts agent_spawn from assistant tool_use Agent entries,
   * and agent_progress/agent_complete from system task_* events.
   *
   * @param line - A single line of stdout from the claude CLI
   * @param runId - The current run ID (unused, kept for API symmetry)
   * @param nodeId - The current node ID (unused, kept for API symmetry)
   * @returns ParsedAgentEvent or null if not an agent event
   */
  static parseAgentEvent(line: string, _runId: string, _nodeId: string): ParsedAgentEvent | null {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return null;
    }

    const type = parsed.type as string | undefined;

    // Extract agent spawn from assistant tool_use Agent entry
    if (type === "assistant") {
      const message = parsed.message as { content?: unknown[] } | undefined;
      const content = message?.content;
      if (!Array.isArray(content)) return null;

      for (const item of content) {
        const entry = item as Record<string, unknown>;
        if (entry.type === "tool_use" && entry.name === "Agent") {
          const input = entry.input as Record<string, unknown> | undefined;
          return {
            kind: "agent_spawn",
            taskId: "", // will be linked when task_started arrives
            toolUseId: entry.id as string,
            agentName: (input?.name as string) || (input?.description as string) || "Agent",
            agentType: (input?.subagent_type as string) || "general-purpose",
            description: (input?.description as string) || "",
          };
        }
      }
      return null;
    }

    if (type !== "system") return null;
    const subtype = parsed.subtype as string;

    if (subtype === "task_started") {
      return {
        kind: "agent_spawn",
        taskId: parsed.task_id as string,
        toolUseId: parsed.tool_use_id as string,
      };
    }

    if (subtype === "task_progress") {
      let tokenCount: number | undefined;
      const usage = parsed.usage;
      if (typeof usage === "string") {
        const match = usage.match(/total_tokens['":]?\s*['":]?\s*(\d+)/);
        if (match) tokenCount = parseInt(match[1], 10);
      } else if (usage && typeof usage === "object") {
        const tokens = (usage as Record<string, unknown>).total_tokens;
        if (typeof tokens === "number") tokenCount = tokens;
      }
      return {
        kind: "agent_progress",
        taskId: parsed.task_id as string,
        toolUseId: parsed.tool_use_id as string,
        description: parsed.description as string,
        lastTool: parsed.last_tool_name as string,
        tokenCount,
      };
    }

    if (subtype === "task_notification") {
      return {
        kind: "agent_complete",
        taskId: parsed.task_id as string,
        status: parsed.status as string,
        description: (parsed.summary as string) || "",
      };
    }

    return null;
  }
}

/**
 * Type guard to check if a message is a ChatCompleteMessage.
 *
 * @param msg - The value to check
 * @returns True if the value is a ChatCompleteMessage
 */
export function isComplete(msg: unknown): msg is ChatCompleteMessage {
  if (msg === null || msg === undefined || typeof msg !== "object") {
    return false;
  }
  return "durationMs" in (msg as Record<string, unknown>);
}
