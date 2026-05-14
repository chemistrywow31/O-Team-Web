export interface TeamSourceMeta {
  originalName?: string;
  gitUrl?: string;
  localPath?: string;
}

/** A single agent declared in `.claude/agents/**\/*.md`. */
export interface ClaudeAgentInfo {
  /** File basename without `.md`; stable identifier. */
  name: string;
  /** Human-readable name from frontmatter (e.g. "Backend Engineer"). */
  displayName?: string;
  description?: string;
}

/** A single skill declared in `.claude/skills/<slug>/SKILL.md`. */
export interface ClaudeSkillInfo {
  name: string;
  displayName?: string;
  description?: string;
  /** When true, the skill is gated behind explicit invocation (entry-point). */
  disableModelInvocation: boolean;
}

/** A single rule declared in `.claude/rules/*.md`. */
export interface ClaudeRuleInfo {
  name: string;
  displayName?: string;
  description?: string;
}

/**
 * Snapshot of `.claude/` assets taken when a Team is imported.
 * Used by the canvas card stats strip and the Team internals panel.
 */
export interface ClaudeAssets {
  agents: ClaudeAgentInfo[];
  skills: ClaudeSkillInfo[];
  rules: ClaudeRuleInfo[];
}

/** Kind discriminator for `.claude/` assets. */
export type ClaudeAssetKind = "agent" | "skill" | "rule";

/**
 * Lazy-loaded full content of a single `.claude/` asset.
 * Returned by `GET /api/v1/teams/:teamId/asset?kind=...&name=...`.
 */
export interface ClaudeAssetDetail {
  kind: ClaudeAssetKind;
  name: string;
  /** Parsed YAML frontmatter (empty object when no frontmatter). */
  frontmatter: Record<string, unknown>;
  /** Markdown body — content after the closing `---`. */
  body: string;
  /** Path relative to `<team>/.claude/` (e.g. `agents/backend-engineer.md`). */
  relativePath: string;
}

export interface Team {
  _id: string;
  name: string;
  slug: string;
  source: "zip" | "git" | "local" | "demo";
  sourceMeta: TeamSourceMeta;
  fsPath: string;
  claudeMdPreview: string;
  agentCount: number;
  entrySkill: string | null;
  /** Snapshot of `.claude/` assets captured at import time. */
  claudeAssets?: ClaudeAssets;
  createdAt: Date;
  updatedAt: Date;
}
