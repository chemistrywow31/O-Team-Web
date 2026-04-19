import path from "path";
import { readFile, readdir } from "fs/promises";
import { parseSkillFrontmatter, hasDisableModelInvocation } from "./skill-md-parser.js";
import { logger } from "../logger.js";

const CANONICAL_NAME = "boss";

export async function detectEntrySkill(teamFsPath: string): Promise<string | null> {
  const skillsDir = path.join(teamFsPath, ".claude", "skills");

  let entries: import("fs").Dirent[];
  try {
    entries = await readdir(skillsDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const candidates: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillMdPath = path.join(skillsDir, entry.name, "SKILL.md");
    let content: string;
    try {
      content = await readFile(skillMdPath, "utf-8");
    } catch {
      continue;
    }
    const fm = parseSkillFrontmatter(content);
    if (fm === null) {
      logger.warn("Skipping unparseable SKILL.md during entry-skill detection", {
        path: skillMdPath,
      });
      continue;
    }
    if (hasDisableModelInvocation(fm)) {
      candidates.push(entry.name);
    }
  }

  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  if (candidates.includes(CANONICAL_NAME)) return CANONICAL_NAME;

  const sorted = [...candidates].sort();
  logger.warn("Multiple entry-skill candidates without canonical 'boss'; picking alphabetically first", {
    teamFsPath,
    candidates: sorted,
    chosen: sorted[0],
  });
  return sorted[0];
}
