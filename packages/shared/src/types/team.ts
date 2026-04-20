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
