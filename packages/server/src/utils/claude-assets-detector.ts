import path from "path";
import { readFile, readdir } from "fs/promises";
import type { Dirent } from "fs";
import type {
  ClaudeAgentInfo,
  ClaudeAssetDetail,
  ClaudeAssetKind,
  ClaudeAssets,
  ClaudeRuleInfo,
  ClaudeSkillInfo,
} from "@o-team/shared";
import { parseSkillFrontmatter } from "./skill-md-parser.js";
import { logger } from "./../logger.js";

export type { ClaudeAgentInfo, ClaudeAssets, ClaudeRuleInfo, ClaudeSkillInfo };

const EMPTY: ClaudeAssets = { agents: [], skills: [], rules: [] };

export async function detectClaudeAssets(teamFsPath: string): Promise<ClaudeAssets> {
  const claudeDir = path.join(teamFsPath, ".claude");
  const [agents, skills, rules] = await Promise.all([
    scanAgents(path.join(claudeDir, "agents")),
    scanSkills(path.join(claudeDir, "skills")),
    scanRules(path.join(claudeDir, "rules")),
  ]);
  return { agents, skills, rules };
}

async function scanAgents(dir: string): Promise<ClaudeAgentInfo[]> {
  const files = await walkMarkdownFiles(dir);
  const agents: ClaudeAgentInfo[] = [];
  for (const file of files) {
    const name = path.basename(file, ".md");
    const fm = await readFrontmatter(file);
    agents.push({
      name,
      displayName: typeof fm?.name === "string" ? fm.name : undefined,
      description: typeof fm?.description === "string" ? fm.description : undefined,
    });
  }
  agents.sort((a, b) => a.name.localeCompare(b.name));
  return agents;
}

async function scanSkills(dir: string): Promise<ClaudeSkillInfo[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const skills: ClaudeSkillInfo[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillMd = path.join(dir, entry.name, "SKILL.md");
    const fm = await readFrontmatter(skillMd);
    if (fm === null) {
      try {
        await readFile(skillMd, "utf-8");
      } catch {
        continue;
      }
    }
    skills.push({
      name: entry.name,
      displayName: typeof fm?.name === "string" ? fm.name : entry.name,
      description: typeof fm?.description === "string" ? fm.description : undefined,
      disableModelInvocation: fm?.["disable-model-invocation"] === true,
    });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

async function scanRules(dir: string): Promise<ClaudeRuleInfo[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const rules: ClaudeRuleInfo[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const file = path.join(dir, entry.name);
    const fm = await readFrontmatter(file);
    const name = entry.name.slice(0, -3);
    rules.push({
      name,
      displayName: typeof fm?.name === "string" ? fm.name : undefined,
      description: typeof fm?.description === "string" ? fm.description : undefined,
    });
  }
  rules.sort((a, b) => a.name.localeCompare(b.name));
  return rules;
}

async function walkMarkdownFiles(dir: string): Promise<string[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = await walkMarkdownFiles(full);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(full);
    }
  }
  return results;
}

async function readFrontmatter(file: string): Promise<Record<string, unknown> | null> {
  let content: string;
  try {
    content = await readFile(file, "utf-8");
  } catch {
    return null;
  }
  const fm = parseSkillFrontmatter(content);
  if (fm === null) {
    logger.warn("Unparseable frontmatter while scanning .claude assets", { path: file });
    return null;
  }
  return fm as Record<string, unknown>;
}

export { EMPTY as EMPTY_CLAUDE_ASSETS };

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\s*(\r?\n|$)/;

/**
 * Resolve the on-disk file path for a `.claude/` asset.
 * Returns `null` when the file does not exist or the resolved path escapes
 * the team filesystem root (defence against path traversal via `name`).
 */
async function resolveAssetPath(
  teamFsPath: string,
  kind: ClaudeAssetKind,
  name: string,
): Promise<{ filePath: string; relativePath: string } | null> {
  if (!name || name.includes("\0")) return null;

  const claudeDir = path.resolve(teamFsPath, ".claude");

  let candidate: string;
  let relative: string;
  if (kind === "agent") {
    relative = path.join("agents", `${name}.md`);
  } else if (kind === "skill") {
    relative = path.join("skills", name, "SKILL.md");
  } else if (kind === "rule") {
    relative = path.join("rules", `${name}.md`);
  } else {
    return null;
  }
  candidate = path.resolve(claudeDir, relative);

  if (!candidate.startsWith(claudeDir + path.sep) && candidate !== claudeDir) {
    return null;
  }

  // For agents, the `name` field stored in ClaudeAgentInfo is the basename
  // (the recursive scanner flattens nested files). Try the direct path first;
  // if missing, search recursively for a basename match.
  try {
    await readFile(candidate, "utf-8");
    return { filePath: candidate, relativePath: relative };
  } catch {
    if (kind !== "agent") return null;
    const all = await walkMarkdownFiles(path.join(claudeDir, "agents"));
    const match = all.find((f) => path.basename(f, ".md") === name);
    if (!match) return null;
    if (!match.startsWith(claudeDir + path.sep)) return null;
    return { filePath: match, relativePath: path.relative(claudeDir, match) };
  }
}

/**
 * Read a single `.claude/` asset's full content (frontmatter + body).
 * Returns `null` when the asset is not found.
 */
export async function readClaudeAssetDetail(
  teamFsPath: string,
  kind: ClaudeAssetKind,
  name: string,
): Promise<ClaudeAssetDetail | null> {
  const resolved = await resolveAssetPath(teamFsPath, kind, name);
  if (!resolved) return null;

  let content: string;
  try {
    content = await readFile(resolved.filePath, "utf-8");
  } catch {
    return null;
  }

  const match = content.match(FRONTMATTER_PATTERN);
  let frontmatter: Record<string, unknown> = {};
  let body = content;
  if (match) {
    body = content.slice(match[0].length);
    const parsed = parseSkillFrontmatter(content);
    if (parsed) frontmatter = parsed as Record<string, unknown>;
  }

  return {
    kind,
    name,
    frontmatter,
    body,
    relativePath: resolved.relativePath,
  };
}
