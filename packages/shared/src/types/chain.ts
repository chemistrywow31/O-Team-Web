export type EffortLevel = "low" | "medium" | "high" | "xhigh" | "max";

export const EFFORT_LEVELS: EffortLevel[] = [
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

export interface ChainStep {
  /**
   * Stable identifier derived from step position and title slug (e.g. "01-research").
   * Computed server-side; clients may omit when creating/updating.
   * Used as the target of `{{node:<id>}}` references in other steps' prompts.
   */
  id?: string;
  title: string;
  prompt: string;
  /**
   * Optional per-step model override (e.g. "claude-opus-4-7"). Free-form string.
   */
  model?: string;
  /**
   * Optional per-step effort level. Mapped to CLAUDE_CODE_EFFORT_LEVEL at execution.
   */
  effort?: EffortLevel;
}

export interface PromptChain {
  _id: string;
  name: string;
  slug: string;
  stepCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PromptChainDetail extends PromptChain {
  steps: ChainStep[];
  markdown: string;
}

export type ValidationSeverity = "issue" | "warning";

export interface ChainValidationMessage {
  severity: ValidationSeverity;
  code: string;
  message: string;
  stepIndex?: number;
}

export interface ChainValidationResult {
  ok: boolean;
  issues: ChainValidationMessage[];
  warnings: ChainValidationMessage[];
}

export interface ChainImportResult {
  name: string;
  steps: ChainStep[];
  validation: ChainValidationResult;
}
