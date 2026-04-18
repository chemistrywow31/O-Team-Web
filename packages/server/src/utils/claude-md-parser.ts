import { readdir, access } from "fs/promises";
import path from "path";

const H1_REGEX = /^# (.+)$/;
const MAX_SCAN_LINES = 10;
const PREVIEW_MAX_LENGTH = 500;

/**
 * Parse the team name from CLAUDE.md content by finding the first H1 header.
 *
 * Scans the first 10 lines for a line matching `# Title`.
 * Returns the title text trimmed, or null if no H1 found.
 *
 * @param content - The raw CLAUDE.md content string
 * @returns The extracted team name, or null if no H1 found
 */
export function parseName(content: string): string | null {
  const lines = content.split("\n");
  const scanLines = lines.slice(0, MAX_SCAN_LINES);

  for (const line of scanLines) {
    const match = H1_REGEX.exec(line);
    if (match) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * Extract a preview of CLAUDE.md content (first 500 characters).
 *
 * @param content - The raw CLAUDE.md content string
 * @returns The first 500 characters of the content
 */
export function parsePreview(content: string): string {
  return content.slice(0, PREVIEW_MAX_LENGTH);
}

/**
 * Count the number of .md agent files recursively under `.claude/agents/`.
 *
 * @param teamDirPath - The root directory of the team
 * @returns The number of .md files found, or 0 if the agents directory does not exist
 */
export async function countAgents(teamDirPath: string): Promise<number> {
  const agentsDir = path.join(teamDirPath, ".claude", "agents");

  try {
    await access(agentsDir);
  } catch {
    return 0;
  }

  const entries = await readdir(agentsDir, { withFileTypes: true });
  let count = 0;

  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(".md")) {
      count++;
    }
  }

  return count;
}
