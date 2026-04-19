import yaml from "js-yaml";

export interface SkillFrontmatter {
  name?: string;
  description?: string;
  "disable-model-invocation"?: boolean;
  "allowed-tools"?: unknown;
  [key: string]: unknown;
}

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\s*(\r?\n|$)/;

export function parseSkillFrontmatter(content: string): SkillFrontmatter | null {
  if (!content || typeof content !== "string") return null;
  const match = content.match(FRONTMATTER_PATTERN);
  if (!match) return null;
  const body = match[1];
  try {
    const parsed = yaml.load(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as SkillFrontmatter;
  } catch {
    return null;
  }
}

export function hasDisableModelInvocation(fm: SkillFrontmatter | null): boolean {
  return fm !== null && fm["disable-model-invocation"] === true;
}
