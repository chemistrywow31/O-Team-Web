import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "path";
import { mkdir, writeFile, rm } from "fs/promises";
import { tmpdir } from "os";

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { detectEntrySkill } from "../utils/entry-skill-detector.js";
import { logger } from "../logger.js";

const FM_TRUE = '---\nname: {NAME}\ndisable-model-invocation: true\n---\n\nbody';
const FM_FALSE = '---\nname: {NAME}\n---\n\nbody';

async function writeSkill(teamRoot: string, skillName: string, content: string): Promise<void> {
  const dir = path.join(teamRoot, ".claude", "skills", skillName);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "SKILL.md"), content, "utf-8");
}

describe("detectEntrySkill", () => {
  let teamRoot: string;

  beforeEach(async () => {
    teamRoot = path.join(tmpdir(), `entryskill-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await mkdir(teamRoot, { recursive: true });
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await rm(teamRoot, { recursive: true, force: true });
  });

  it("returns null when .claude/skills does not exist", async () => {
    expect(await detectEntrySkill(teamRoot)).toBeNull();
  });

  it("returns the skill name when a single boss skill is present", async () => {
    await writeSkill(teamRoot, "boss", FM_TRUE.replace("{NAME}", "Boss"));
    expect(await detectEntrySkill(teamRoot)).toBe("boss");
  });

  it("returns a branded alias when it is the only entry skill", async () => {
    await writeSkill(teamRoot, "levi", FM_TRUE.replace("{NAME}", "Levi"));
    expect(await detectEntrySkill(teamRoot)).toBe("levi");
  });

  it("prefers 'boss' when multiple candidates include it", async () => {
    await writeSkill(teamRoot, "levi", FM_TRUE.replace("{NAME}", "Levi"));
    await writeSkill(teamRoot, "boss", FM_TRUE.replace("{NAME}", "Boss"));
    await writeSkill(teamRoot, "a-team", FM_TRUE.replace("{NAME}", "A-Team"));
    expect(await detectEntrySkill(teamRoot)).toBe("boss");
  });

  it("falls back to alphabetical order when no canonical boss exists and logs a warning", async () => {
    await writeSkill(teamRoot, "levi", FM_TRUE.replace("{NAME}", "Levi"));
    await writeSkill(teamRoot, "a-team", FM_TRUE.replace("{NAME}", "A-Team"));
    expect(await detectEntrySkill(teamRoot)).toBe("a-team");
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("Multiple entry-skill candidates"),
      expect.objectContaining({ chosen: "a-team" }),
    );
  });

  it("returns null when no skills have disable-model-invocation: true", async () => {
    await writeSkill(teamRoot, "helper", FM_FALSE.replace("{NAME}", "Helper"));
    await writeSkill(teamRoot, "tools", FM_FALSE.replace("{NAME}", "Tools"));
    expect(await detectEntrySkill(teamRoot)).toBeNull();
  });

  it("skips skill with malformed YAML, uses the valid one, and logs a warning", async () => {
    await writeSkill(teamRoot, "broken", "---\nname: [unclosed\n---\nbody");
    await writeSkill(teamRoot, "boss", FM_TRUE.replace("{NAME}", "Boss"));
    expect(await detectEntrySkill(teamRoot)).toBe("boss");
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("Skipping unparseable SKILL.md"),
      expect.objectContaining({ path: expect.stringContaining("broken") }),
    );
  });

  it("ignores entries without SKILL.md", async () => {
    const emptyDir = path.join(teamRoot, ".claude", "skills", "empty-shell");
    await mkdir(emptyDir, { recursive: true });
    await writeSkill(teamRoot, "boss", FM_TRUE.replace("{NAME}", "Boss"));
    expect(await detectEntrySkill(teamRoot)).toBe("boss");
  });

  it("ignores files that are not directories in skills folder", async () => {
    const skillsDir = path.join(teamRoot, ".claude", "skills");
    await mkdir(skillsDir, { recursive: true });
    await writeFile(path.join(skillsDir, "README.md"), "not a skill", "utf-8");
    await writeSkill(teamRoot, "boss", FM_TRUE.replace("{NAME}", "Boss"));
    expect(await detectEntrySkill(teamRoot)).toBe("boss");
  });
});
