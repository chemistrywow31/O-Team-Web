/**
 * Pure function module for assembling CLI commands.
 *
 * Per design decision D1, ALL execution now uses
 * `claude -p "<prompt>" --output-format stream-json --verbose`.
 * Both auto-proceed and step-by-step modes produce the same command shape;
 * the difference is handled by WorkflowRunner (auto-advance vs pause).
 *
 * Prompt suffixes separate "do your work" from "write handoff summary":
 * - Teams do their normal work (code, docs, files) first
 * - Non-last nodes additionally write output.md as a handoff summary for downstream
 * - Last nodes skip output.md (no downstream to hand off to)
 * - Follow-up prompts use lighter suffixes (update output.md only if work changed)
 *
 * Context isolation: each run gets a run-scoped subdirectory (`<runId>/`)
 * for input.md and output.md, preventing race conditions between parallel runs.
 */

/**
 * Hard-required handoff block appended to every non-last, non-follow-up node.
 * Phrased as a non-negotiable requirement so Claude does not skip it after
 * getting absorbed in the main task. The server also verifies the file
 * exists on node exit — missing output.md transitions the node to ERROR.
 */
function mandatoryHandoffBlock(runId: string): string {
  return (
    `<handoff_requirement>\n` +
    `MANDATORY — this is NOT optional and NOT skippable.\n\n` +
    `Before you exit, you MUST write a handoff summary to \`${runId}/output.md\` ` +
    `in the current working directory. This file is how the next team in the ` +
    `pipeline receives your work. If this file is missing when you exit, the ` +
    `run is marked as failed and the next team cannot start — even if your ` +
    `main task succeeded.\n\n` +
    `The file must include:\n` +
    `- What you accomplished (files touched, changes made, results produced)\n` +
    `- Key decisions and their rationale\n` +
    `- Anything the next team needs to know (gotchas, context, assumptions, open questions)\n` +
    `- Paths or references the next team should consult\n\n` +
    `Rules:\n` +
    `- Write \`${runId}/output.md\` LAST, after all other work is complete.\n` +
    `- Even if your main task is blocked, incomplete, or errored out, still write \`${runId}/output.md\` describing the current state so the next team can react.\n` +
    `- Do not substitute another filename or location — it must be exactly \`${runId}/output.md\` under the current working directory.\n` +
    `</handoff_requirement>`
  );
}

/**
 * Build the prompt suffix for first node (no upstream, not last) — do work + write handoff.
 * Uses run-scoped directory for output.md.
 */
export function promptSuffixNoContext(runId: string): string {
  return (
    "Do your work as you normally would — write code, documentation, and files to the appropriate locations.\n\n" +
    mandatoryHandoffBlock(runId)
  );
}

/**
 * Build the prompt suffix for nodes WITH upstream context (not last) — read input + do work + write handoff.
 * Uses run-scoped directory for both input.md and output.md.
 */
export function promptSuffixWithContext(runId: string): string {
  return (
    `Read \`${runId}/input.md\` first — it contains the handoff summary from the previous team in the pipeline.\n\n` +
    "Do your work as you normally would — write code, documentation, and files to the appropriate locations.\n\n" +
    mandatoryHandoffBlock(runId)
  );
}

/**
 * Build the prompt suffix for last node (no upstream) — do work only, no handoff needed.
 */
export function promptSuffixLastNode(): string {
  return "Do your work as you normally would — write code, documentation, and files to the appropriate locations.";
}

/**
 * Build the prompt suffix for last node WITH upstream context — read input + do work, no handoff.
 * Uses run-scoped directory for input.md.
 */
export function promptSuffixLastNodeWithContext(runId: string): string {
  return (
    `Read \`${runId}/input.md\` first — it contains the handoff summary from the previous team in the pipeline.\n\n` +
    "Do your work as you normally would — write code, documentation, and files to the appropriate locations."
  );
}

/**
 * Build the follow-up suffix for non-last nodes — update handoff if work changed.
 * Uses run-scoped directory for output.md.
 */
export function promptSuffixFollowup(runId: string): string {
  return `If this changes your deliverables, update \`${runId}/output.md\` to reflect the latest state.`;
}

/** Follow-up suffix for last nodes — no handoff concern. */
export const PROMPT_SUFFIX_FOLLOWUP_LAST = "";

/**
 * Expand `{{node:<id>}}` references in a prompt. Each tag is replaced with
 * the referenced node's `output.md` wrapped in `<output id="..">...</output>`.
 * If the referenced output is missing, the tag becomes a sentinel so the model
 * can see the reference but knows the content is unavailable.
 *
 * For chain runs each prior step's output lives at
 * `<workspaceRoot>/<nodeId>/<runId>/output.md` (see run-service layout).
 *
 * @param prompt raw prompt text, possibly containing `{{node:<id>}}` tokens
 * @param workspaceRoot run-scoped workspace root
 * @param runId run id used as the per-step subfolder name
 * @param priorIds node ids that have already executed in this run
 */
export async function expandNodeRefs(
  prompt: string,
  workspaceRoot: string,
  runId: string,
  priorIds: string[],
): Promise<string> {
  if (!prompt || !prompt.includes("{{")) return prompt;
  const pattern = /\{\{\s*node\s*:\s*([a-zA-Z0-9_\-.]+)\s*\}\}/g;

  const priorSet = new Set(priorIds);
  const resolved: Record<string, string> = {};

  // Read all referenced outputs once (deduplicated)
  const refs = new Set<string>();
  for (const m of prompt.matchAll(pattern)) refs.add(m[1]);

  const path = await import("path");
  const { readFile } = await import("fs/promises");
  for (const refId of refs) {
    if (!priorSet.has(refId)) {
      resolved[refId] = `<output id="${refId}" status="not_yet_available"/>`;
      continue;
    }
    const outPath = path.join(workspaceRoot, refId, runId, "output.md");
    try {
      const content = (await readFile(outPath, "utf-8")).trim();
      resolved[refId] = `<output id="${refId}">\n${content}\n</output>`;
    } catch {
      resolved[refId] = `<output id="${refId}" status="read_error"/>`;
    }
  }

  return prompt.replace(pattern, (_, id: string) => resolved[id] ?? `<output id="${id}" status="not_yet_available"/>`);
}

/**
 * Escape shell-sensitive characters within a double-quoted string.
 */
function escapeForShell(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\$/g, "\\$")
    .replace(/`/g, "\\`");
}

/**
 * The result of assembling a CLI command: both the shell-escaped command
 * string and the raw (unescaped) prompt text for audit/traceability.
 */
export interface AssembledCommand {
  /** Full CLI command string with shell-escaped prompt. */
  command: string;
  /** Raw unescaped prompt text (user prompt + suffix). */
  fullPrompt: string;
}

/**
 * Assembles the CLI command string for node execution.
 *
 * All execution uses `claude -p "<prompt>" --output-format stream-json --verbose --dangerously-skip-permissions`.
 *
 * @param runId - The run ID, used to scope context files to `<runId>/output.md` and `<runId>/input.md`
 * @param autoProceed - Whether the node runs non-interactively (kept for backward compat)
 * @param prompt - Optional user prompt to prepend before suffix
 * @param hasUpstreamContext - Whether this node has upstream context (default true for backward compat)
 * @param isLastNode - Whether this is the last node in the pipeline (no downstream handoff)
 * @param isFollowUp - Whether this is a follow-up prompt (lighter suffix)
 * @returns An AssembledCommand with both the CLI command and raw prompt text
 */
export interface AssembleOptions {
  /** Optional model override, forwarded as `--model <value>` to the CLI. */
  model?: string;
  /**
   * Optional entry-skill identifier (e.g., "boss", "levi") detected on the team.
   * When set, the assembled prompt is prefixed with `/<entrySkill> ` so that
   * A-Team coordinator workflows gated by `disable-model-invocation: true` fire.
   * When null/empty/omitted, the prompt is byte-for-byte identical to legacy output.
   */
  entrySkill?: string | null;
}

export function assembleCommand(
  runId: string,
  autoProceed: boolean,
  prompt?: string,
  hasUpstreamContext: boolean = true,
  isLastNode: boolean = false,
  isFollowUp: boolean = false,
  options: AssembleOptions = {},
): AssembledCommand {
  let suffix: string;

  if (isFollowUp) {
    // Follow-up prompts use lighter suffixes
    suffix = isLastNode ? PROMPT_SUFFIX_FOLLOWUP_LAST : promptSuffixFollowup(runId);
  } else if (isLastNode) {
    // Last node: do work only, no handoff
    suffix = hasUpstreamContext ? promptSuffixLastNodeWithContext(runId) : promptSuffixLastNode();
  } else {
    // Non-last node: do work + write handoff
    suffix = hasUpstreamContext ? promptSuffixWithContext(runId) : promptSuffixNoContext(runId);
  }

  const entrySkill = options.entrySkill && options.entrySkill.trim() ? options.entrySkill.trim() : null;
  const trimmedPrompt = prompt && prompt.trim() ? prompt.trim() : "";

  let body: string;
  if (entrySkill && trimmedPrompt) {
    body = `/${entrySkill} ${trimmedPrompt}`;
  } else if (entrySkill) {
    body = `/${entrySkill}`;
  } else {
    body = trimmedPrompt;
  }

  let rawPrompt: string;
  if (body && suffix) {
    rawPrompt = `${body}\n\n${suffix}`;
  } else if (body) {
    rawPrompt = body;
  } else {
    rawPrompt = suffix;
  }

  const escaped = escapeForShell(rawPrompt);
  const modelFlag =
    options.model && options.model.trim()
      ? ` --model ${escapeForShell(options.model.trim())}`
      : "";
  return {
    command: `claude -p "${escaped}" --output-format stream-json --verbose --dangerously-skip-permissions${modelFlag}`,
    fullPrompt: rawPrompt,
  };
}
