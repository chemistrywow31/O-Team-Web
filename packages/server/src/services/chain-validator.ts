import type {
  ChainStep,
  EffortLevel,
  ChainValidationMessage,
  ChainValidationResult,
} from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import { computeStepId, extractNodeRefs } from "./chain-utils.js";

export type ValidationMessage = ChainValidationMessage;
export type ValidationResult = ChainValidationResult;

const EFFORT_SET = new Set<EffortLevel>(EFFORT_LEVELS);
const VALID_MODES = new Set(["auto", "gate"]);

/**
 * Validate a list of chain steps. Returns structured issues (blocking) and
 * warnings (non-blocking). A result with any issue sets `ok = false`.
 *
 * - Empty `prompt` after trimming → issue
 * - Duplicate computed step id → issue
 * - Invalid `effort` value → issue
 * - Invalid `mode` value → issue (chain steps only accept auto/gate)
 * - `{{node:<id>}}` referencing unknown id → warning
 * - `{{node:<id>}}` referencing self or a later step → warning
 */
export interface ValidateOptions {
  /**
   * When true, an empty `name` produces a blocking issue. When false, it is
   * skipped so live/dry-run validation against in-progress drafts stays quiet.
   * Defaults to true.
   */
  requireName?: boolean;
}

export function validateChainSteps(
  name: string,
  steps: Array<
    ChainStep & {
      mode?: string;
    }
  >,
  opts: ValidateOptions = {},
): ValidationResult {
  const issues: ValidationMessage[] = [];
  const warnings: ValidationMessage[] = [];

  const requireName = opts.requireName !== false;
  const trimmedName = (name ?? "").trim();
  if (requireName && !trimmedName) {
    issues.push({
      severity: "issue",
      code: "NAME_REQUIRED",
      message: "Chain name is required.",
    });
  }

  if (!Array.isArray(steps) || steps.length === 0) {
    issues.push({
      severity: "issue",
      code: "NO_STEPS",
      message: "At least one step is required.",
    });
    return { ok: false, issues, warnings };
  }

  const computedIds: string[] = steps.map((s, i) =>
    computeStepId(i, (s.title ?? "").toString()),
  );

  const idCounts = new Map<string, number>();
  for (const id of computedIds) {
    idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
  }
  const idSet = new Set(computedIds);

  steps.forEach((step, i) => {
    const prompt = typeof step.prompt === "string" ? step.prompt : "";
    if (prompt.trim().length === 0) {
      issues.push({
        severity: "issue",
        code: "EMPTY_PROMPT",
        message: `Step ${i + 1} has an empty prompt.`,
        stepIndex: i,
      });
    }

    if (idCounts.get(computedIds[i])! > 1) {
      issues.push({
        severity: "issue",
        code: "DUPLICATE_ID",
        message: `Step ${i + 1} resolves to duplicate id "${computedIds[i]}". Rename the step title to disambiguate.`,
        stepIndex: i,
      });
    }

    if (step.mode !== undefined && !VALID_MODES.has(String(step.mode))) {
      issues.push({
        severity: "issue",
        code: "INVALID_MODE",
        message: `Step ${i + 1} has invalid mode "${step.mode}". Must be "auto" or "gate".`,
        stepIndex: i,
      });
    }

    if (
      step.effort !== undefined &&
      step.effort !== null &&
      !EFFORT_SET.has(step.effort as EffortLevel)
    ) {
      issues.push({
        severity: "issue",
        code: "INVALID_EFFORT",
        message: `Step ${i + 1} has invalid effort "${step.effort}". Must be one of ${EFFORT_LEVELS.join(", ")}.`,
        stepIndex: i,
      });
    }

    if (
      step.model !== undefined &&
      step.model !== null &&
      typeof step.model === "string" &&
      step.model.trim().length === 0
    ) {
      // Empty model is fine (treated as inherit) — not a warning
    }

    const refs = extractNodeRefs(prompt);
    for (const refId of refs) {
      if (!idSet.has(refId)) {
        warnings.push({
          severity: "warning",
          code: "UNKNOWN_REF",
          message: `Step ${i + 1} references unknown step id "${refId}". Check the {{node:${refId}}} tag.`,
          stepIndex: i,
        });
        continue;
      }
      const refIdx = computedIds.indexOf(refId);
      if (refIdx >= i) {
        warnings.push({
          severity: "warning",
          code: "FORWARD_REF",
          message: `Step ${i + 1} references "${refId}" which runs at the same position or later. Output will not be available.`,
          stepIndex: i,
        });
      }
    }
  });

  return {
    ok: issues.length === 0,
    issues,
    warnings,
  };
}
