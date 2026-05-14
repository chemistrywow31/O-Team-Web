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
 * Prompt-kind suffix for first node (no upstream, not last). Pure-prompt nodes
 * have no team / coordinator behind them — they are direct LLM tasks. The
 * suffix steers the model toward processing the user's instruction directly
 * and prevents it from inventing source content when none was provided.
 */
export function promptKindSuffixNoContext(runId: string): string {
  return (
    "Treat the instruction above as the task. Produce the requested output directly — do not write code, scaffold files, or take coordinator-style actions unless the instruction explicitly asks for it.\n\n" +
    `If the instruction requires source content (an article, document, URL, dataset, or upstream output) that was not provided to you, do NOT invent or fabricate that source. Instead, write \`${runId}/output.md\` with a short note describing exactly what input is missing and what the next team needs to provide.\n\n` +
    `Otherwise, write your result to \`${runId}/output.md\` so the next node in the pipeline can read it. The file MUST exist before you exit.`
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
 * Prompt-kind suffix for nodes WITH upstream context (not last). Treats
 * `input.md` as the source content the instruction operates on (e.g., the
 * article to summarize), not as a "handoff" to coordinate with.
 */
export function promptKindSuffixWithContext(runId: string): string {
  return (
    `Read \`${runId}/input.md\` first — it contains the upstream node's output, which is the source content this instruction operates on (the article to summarize, the data to extract from, etc.). Apply the instruction above directly to that content — do not summarize the workflow itself, the run metadata, or how the file was produced.\n\n` +
    "Produce the requested output directly — do not write code, scaffold files, or take coordinator-style actions unless the instruction explicitly asks for it.\n\n" +
    `Write your result to \`${runId}/output.md\` so the next node in the pipeline can read it. The file MUST exist before you exit.`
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

/** Prompt-kind suffix for the last node (no upstream, no handoff). */
export function promptKindSuffixLastNode(): string {
  return (
    "Treat the instruction above as the task. Produce the requested output directly — do not write code, scaffold files, or take coordinator-style actions unless the instruction explicitly asks for it.\n\n" +
    "If the instruction requires source content (article, document, URL, dataset) that was not provided, say so explicitly in your reply rather than fabricating that source."
  );
}

/** Prompt-kind suffix for the last node WITH upstream context (no handoff). */
export function promptKindSuffixLastNodeWithContext(runId: string): string {
  return (
    `Read \`${runId}/input.md\` first — it contains the upstream node's output, which is the source content this instruction operates on. Apply the instruction above directly to that content — do not summarize the workflow itself, the run metadata, or how the file was produced.\n\n` +
    "Produce the requested output directly — do not write code, scaffold files, or take coordinator-style actions unless the instruction explicitly asks for it."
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
 * A node that has already completed in the current run. Used when expanding
 * `{{node:<id>}}` / `{{step:N}}` tokens: each prior node's `output.md` lives
 * at `<workingDir>/<runId>/output.md` (the context-relay layout is identical
 * for team and prompt nodes — see run-service.ts).
 */
export interface PriorNodeRef {
  /** Stable node id from the workflow / chain. */
  id: string;
  /** Absolute working directory of this node (team fsPath or chain workspace subdir). */
  workingDir: string;
  /** Optional human label, used as a fallback for `{{node:<label>}}` matches. */
  label?: string;
}

/**
 * Expand `{{node:<id>}}`, `{{node:<label>}}` and `{{step:N}}` references in a
 * prompt. Each tag is replaced with the referenced node's `output.md` wrapped
 * in `<output id="…">…</output>`. Missing or unresolved refs become a
 * self-describing sentinel so the model sees the reference but knows the
 * content isn't available.
 *
 * - `{{node:<id-or-label>}}` — matches a prior node by stable id first, then
 *   by label (case-sensitive).
 * - `{{step:N}}` — matches the N-th prior node (1-based index into
 *   `priorNodes`).
 *
 * @param prompt raw prompt text, possibly containing reference tokens
 * @param runId run id used as the per-node subfolder name for output.md
 * @param priorNodes nodes that have already executed in this run, in order
 */
export async function expandNodeRefs(
  prompt: string,
  runId: string,
  priorNodes: readonly PriorNodeRef[],
): Promise<string> {
  if (!prompt || !prompt.includes("{{")) return prompt;

  const nodePattern = /\{\{\s*node\s*:\s*([a-zA-Z0-9_\-.]+)\s*\}\}/g;
  const stepPattern = /\{\{\s*step\s*:\s*(\d+)\s*\}\}/g;

  const byId = new Map<string, PriorNodeRef>();
  const byLabel = new Map<string, PriorNodeRef>();
  for (const n of priorNodes) {
    byId.set(n.id, n);
    if (n.label) byLabel.set(n.label, n);
  }

  type Resolution = { ref: PriorNodeRef | null; display: string };
  const cache = new Map<string, Resolution>();

  for (const m of prompt.matchAll(nodePattern)) {
    const key = `node:${m[1]}`;
    if (cache.has(key)) continue;
    const ref = byId.get(m[1]) ?? byLabel.get(m[1]) ?? null;
    cache.set(key, { ref, display: m[1] });
  }
  for (const m of prompt.matchAll(stepPattern)) {
    const key = `step:${m[1]}`;
    if (cache.has(key)) continue;
    const idx = parseInt(m[1], 10);
    const ref = idx >= 1 && idx <= priorNodes.length ? priorNodes[idx - 1] : null;
    cache.set(key, { ref, display: `step:${m[1]}` });
  }

  const path = await import("path");
  const { readFile } = await import("fs/promises");

  const resolved = new Map<string, string>();
  for (const [key, { ref, display }] of cache) {
    if (!ref) {
      resolved.set(key, `<output ref="${display}" status="not_yet_available"/>`);
      continue;
    }
    const outPath = path.join(ref.workingDir, runId, "output.md");
    try {
      const content = (await readFile(outPath, "utf-8")).trim();
      resolved.set(key, `<output id="${ref.id}">\n${content}\n</output>`);
    } catch {
      resolved.set(key, `<output id="${ref.id}" status="read_error"/>`);
    }
  }

  let result = prompt.replace(
    nodePattern,
    (_, id: string) =>
      resolved.get(`node:${id}`) ?? `<output ref="${id}" status="not_yet_available"/>`,
  );
  result = result.replace(
    stepPattern,
    (_, nStr: string) =>
      resolved.get(`step:${nStr}`) ?? `<output ref="step:${nStr}" status="not_yet_available"/>`,
  );
  return result;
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
 * Tools the headless runner explicitly allows at spawn time.
 *
 * A third-party team's `.claude/settings.json` can put tools like `Write`,
 * `Edit`, or `Agent` in its `ask` bucket for interactive use. In `-p`
 * (non-interactive) mode those prompts can't be answered, so the tools fail
 * silently — even with `--dangerously-skip-permissions` in some paths
 * (notably the Agent tool when it spawns sub-agents).
 *
 * CLI `--allowedTools` entries override any project-level settings, so
 * declaring the full set the runner depends on removes the ambiguity. The
 * list is intentionally conservative: anything here should be safe for an
 * unattended coordinator to use on its own workspace.
 */
const HEADLESS_ALLOWED_TOOLS = [
  "Write",
  "Edit",
  "Agent",
  "Task",
  "Bash",
  "Read",
  "Grep",
  "Glob",
  "WebFetch",
  "WebSearch",
  "TodoWrite",
  "NotebookEdit",
  "BashOutput",
  "KillBash",
  "ExitPlanMode",
] as const;

function formatAllowedToolsFlag(): string {
  const quoted = HEADLESS_ALLOWED_TOOLS.map((t) => `"${t}"`).join(" ");
  return `--allowedTools ${quoted}`;
}

/**
 * Assembles the CLI command string for node execution.
 *
 * All execution uses `claude -p "<prompt>" --output-format stream-json --verbose --dangerously-skip-permissions --permission-mode bypassPermissions --allowedTools ...`.
 *
 * The dual permission flags are belt-and-suspenders: `--dangerously-skip-permissions`
 * handles the general prompt-skip path, `--permission-mode bypassPermissions` is the
 * canonical equivalent, and `--allowedTools` explicitly overrides any third-party
 * team's `settings.json` `ask` entries (which would otherwise deny in `-p` mode).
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
  /**
   * When true, this node is a pure-prompt (PROMPT_SENTINEL) node rather than a
   * team coordinator. Pure-prompt nodes use a different suffix that steers the
   * model toward applying the instruction to upstream content directly,
   * instead of inventing source material or taking coordinator-style actions.
   */
  isPromptKind?: boolean;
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
  const isPromptKind = options.isPromptKind === true;

  if (isFollowUp) {
    // Follow-up prompts use lighter suffixes (same shape for prompt and team kinds)
    suffix = isLastNode ? PROMPT_SUFFIX_FOLLOWUP_LAST : promptSuffixFollowup(runId);
  } else if (isLastNode) {
    // Last node: do work only, no handoff
    if (isPromptKind) {
      suffix = hasUpstreamContext
        ? promptKindSuffixLastNodeWithContext(runId)
        : promptKindSuffixLastNode();
    } else {
      suffix = hasUpstreamContext ? promptSuffixLastNodeWithContext(runId) : promptSuffixLastNode();
    }
  } else {
    // Non-last node: do work + write handoff
    if (isPromptKind) {
      suffix = hasUpstreamContext
        ? promptKindSuffixWithContext(runId)
        : promptKindSuffixNoContext(runId);
    } else {
      suffix = hasUpstreamContext ? promptSuffixWithContext(runId) : promptSuffixNoContext(runId);
    }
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
  const permissionFlags =
    "--dangerously-skip-permissions --permission-mode bypassPermissions " +
    formatAllowedToolsFlag();
  return {
    command: `claude -p "${escaped}" --output-format stream-json --verbose ${permissionFlags}${modelFlag}`,
    fullPrompt: rawPrompt,
  };
}

/** Exported for tests — the tools the runner declares at spawn time. */
export const RUNNER_ALLOWED_TOOLS: readonly string[] = HEADLESS_ALLOWED_TOOLS;
