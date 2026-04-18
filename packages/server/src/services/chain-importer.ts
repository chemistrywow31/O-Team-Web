import yaml from "js-yaml";
import type { ChainStep, EffortLevel } from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import {
  validateChainSteps,
  type ValidationResult,
  type ValidationMessage,
} from "./chain-validator.js";

const EFFORT_SET = new Set<string>(EFFORT_LEVELS);

/** Hard caps applied in the importer to guard against oversized pastes. */
const MAX_YAML_BYTES = 256 * 1024;
const MAX_NODES = 100;

/** CLI fields that are accepted by the schema but silently ignored for chains. */
const DROPPED_NODE_FIELDS = ["identity", "rules", "timeout"] as const;

export interface ImportResult {
  /** Name extracted from YAML (may be overridden by caller). */
  name: string;
  /** Steps parsed and normalized from YAML. */
  steps: ChainStep[];
  /** Validation outcome (issues, warnings). */
  validation: ValidationResult;
}

/**
 * Parse a CLI-compatible pipeline YAML string into chain steps.
 *
 * Only prompt nodes are supported. Presence of `team` / `team_path` on any
 * node produces a blocking issue. `prompt_file` is rejected because paste-mode
 * has no filesystem context to resolve relative paths.
 *
 * Throws ServiceError("INVALID_YAML") on malformed YAML syntax. Semantic issues
 * (team nodes, empty prompts, unknown refs) are returned as validation messages
 * so the UI can render them inline.
 */
export function importPipelineYaml(
  yamlText: string,
  overrideName?: string,
): ImportResult {
  const trimmed = yamlText.trim();
  if (!trimmed) {
    return emptyResult(overrideName, [
      issue("EMPTY_INPUT", "The pasted YAML is empty."),
    ]);
  }

  // Byte cap — uses byte length (UTF-8) rather than .length so multibyte text
  // doesn't slip past the intended limit.
  const byteLen = Buffer.byteLength(trimmed, "utf-8");
  if (byteLen > MAX_YAML_BYTES) {
    return emptyResult(overrideName, [
      issue(
        "YAML_TOO_LARGE",
        `Pasted YAML is ${byteLen} bytes; maximum is ${MAX_YAML_BYTES}. Split into smaller chains.`,
      ),
    ]);
  }

  let doc: unknown;
  try {
    doc = yaml.load(trimmed, { schema: yaml.JSON_SCHEMA });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return emptyResult(overrideName, [
      issue("INVALID_YAML", `YAML parse error: ${message}`),
    ]);
  }

  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    return emptyResult(overrideName, [
      issue("INVALID_YAML", "Top-level YAML must be a mapping."),
    ]);
  }

  const root = doc as Record<string, unknown>;

  const rawNodes = root.nodes;
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) {
    return emptyResult(overrideName, [
      issue("NO_STEPS", "Missing or empty `nodes:` array."),
    ]);
  }
  if (rawNodes.length > MAX_NODES) {
    return emptyResult(overrideName, [
      issue(
        "TOO_MANY_NODES",
        `Pipeline has ${rawNodes.length} nodes; maximum is ${MAX_NODES}.`,
      ),
    ]);
  }

  const extractedName = pickString(root.name) ?? "";
  const name = (overrideName?.trim() || extractedName.trim() || "imported-chain").trim();

  const preIssues: ValidationMessage[] = [];

  // Top-level version warning (non-blocking)
  const preWarnings: ValidationMessage[] = [];
  const version = pickString(root.version);
  if (version !== undefined && version !== "1") {
    preWarnings.push(warning(
      "VERSION_MISMATCH",
      `Pipeline version is "${version}"; expected "1". Continuing anyway.`,
    ));
  }

  const steps: ChainStep[] = [];
  rawNodes.forEach((node, i) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) {
      preIssues.push(issue(
        "INVALID_NODE",
        `Node ${i + 1} must be a mapping.`,
        i,
      ));
      return;
    }
    const n = node as Record<string, unknown>;

    if (pickString(n.team) || pickString(n.team_path)) {
      preIssues.push(issue(
        "TEAM_NODE",
        `Node ${i + 1} is a team node (team / team_path). Only prompt nodes are supported in chains.`,
        i,
      ));
      return;
    }

    const inlinePrompt = pickString(n.prompt) ?? "";
    const promptFile = pickString(n.prompt_file);
    if (promptFile && !inlinePrompt.trim()) {
      // CLI would read the file, but paste-mode has no filesystem context.
      preIssues.push(issue(
        "PROMPT_FILE_UNSUPPORTED",
        `Node ${i + 1} uses prompt_file: "${promptFile}". Inline the prompt content when pasting YAML.`,
        i,
      ));
      return;
    }
    if (promptFile && inlinePrompt.trim()) {
      // Matches CLI behavior: inline prompt wins, prompt_file is ignored.
      preWarnings.push(warning(
        "PROMPT_FILE_IGNORED",
        `Node ${i + 1} has both prompt and prompt_file — prompt_file "${promptFile}" is ignored (CLI parity).`,
        i,
      ));
    }

    // Surface silently-dropped CLI fields so pastes aren't lossy without notice.
    for (const field of DROPPED_NODE_FIELDS) {
      if (n[field] !== undefined && n[field] !== null && n[field] !== "") {
        preWarnings.push(warning(
          "FIELD_IGNORED",
          `Node ${i + 1}: "${field}" is not supported in prompt chains and will be ignored.`,
          i,
        ));
      }
    }

    const prompt = inlinePrompt;
    const nodeId = pickString(n.id);
    const mode = pickString(n.mode);
    const model = pickString(n.model);
    const effortRaw = pickString(n.effort);

    const title = deriveTitleFromNode(nodeId, prompt, i);
    const effort =
      effortRaw && EFFORT_SET.has(effortRaw) ? (effortRaw as EffortLevel) : undefined;

    if (effortRaw && !effort) {
      preIssues.push(issue(
        "INVALID_EFFORT",
        `Node ${i + 1} has invalid effort "${effortRaw}". Must be one of ${EFFORT_LEVELS.join(", ")}.`,
        i,
      ));
    }

    if (mode !== undefined && mode !== "auto" && mode !== "gate") {
      preIssues.push(issue(
        "INVALID_MODE",
        `Node ${i + 1} has invalid mode "${mode}". Must be "auto" or "gate".`,
        i,
      ));
    }

    steps.push({
      title,
      prompt,
      model: model && model.trim() ? model.trim() : undefined,
      effort,
    });
  });

  const semantic = validateChainSteps(name, steps);
  const issues = [...preIssues, ...semantic.issues];
  const warnings = [...preWarnings, ...semantic.warnings];

  return {
    name,
    steps,
    validation: {
      ok: issues.length === 0,
      issues,
      warnings,
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function pickString(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return undefined;
}

function deriveTitleFromNode(
  nodeId: string | undefined,
  prompt: string,
  index: number,
): string {
  // 1) First Markdown H1 in the prompt wins (matches parseChain behavior)
  const headingMatch = prompt.match(/^\s*#\s+([^\n]+)/);
  if (headingMatch) return headingMatch[1].trim();

  // 2) Strip leading NN- from id: "01-research" → "research"
  if (nodeId) {
    const cleaned = nodeId.replace(/^\d+[-_]/, "").trim();
    if (cleaned) return cleaned;
  }

  // 3) Fallback: step number
  return String(index + 1);
}

function issue(code: string, message: string, stepIndex?: number): ValidationMessage {
  const m: ValidationMessage = { severity: "issue", code, message };
  if (stepIndex !== undefined) m.stepIndex = stepIndex;
  return m;
}

function warning(code: string, message: string, stepIndex?: number): ValidationMessage {
  const m: ValidationMessage = { severity: "warning", code, message };
  if (stepIndex !== undefined) m.stepIndex = stepIndex;
  return m;
}

function emptyResult(
  name: string | undefined,
  issues: ValidationMessage[],
): ImportResult {
  return {
    name: (name ?? "").trim(),
    steps: [],
    validation: { ok: false, issues, warnings: [] },
  };
}
