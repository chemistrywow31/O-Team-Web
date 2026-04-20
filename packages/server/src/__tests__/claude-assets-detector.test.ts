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

import { detectClaudeAssets } from "../utils/claude-assets-detector.js";

const AGENT_FM = (name: string, desc: string) =>
  `---\nname: ${name}\ndescription: ${desc}\n---\n\nbody\n`;

const SKILL_FM = (name: string, desc: string, disable = false) =>
  `---\nname: ${name}\ndescription: ${desc}${disable ? "\ndisable-model-invocation: true" : ""}\n---\n\nbody\n`;

const RULE_FM = (name: string, desc: string) =>
  `---\nname: ${name}\ndescription: ${desc}\n---\n\n# ${name}\n\nbody\n`;

async function writeAgent(root: string, subPath: string, content: string): Promise<void> {
  const full = path.join(root, ".claude", "agents", subPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, content, "utf-8");
}

async function writeSkill(root: string, skillName: string, content: string): Promise<void> {
  const dir = path.join(root, ".claude", "skills", skillName);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "SKILL.md"), content, "utf-8");
}

async function writeRule(root: string, filename: string, content: string): Promise<void> {
  const dir = path.join(root, ".claude", "rules");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), content, "utf-8");
}

describe("detectClaudeAssets", () => {
  let teamRoot: string;

  beforeEach(async () => {
    teamRoot = path.join(tmpdir(), `claude-assets-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await mkdir(teamRoot, { recursive: true });
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await rm(teamRoot, { recursive: true, force: true });
  });

  it("returns empty collections when .claude does not exist", async () => {
    const result = await detectClaudeAssets(teamRoot);
    expect(result).toEqual({ agents: [], skills: [], rules: [] });
  });

  it("lists agents from the top level of .claude/agents", async () => {
    await writeAgent(teamRoot, "tech-lead.md", AGENT_FM("Tech Lead", "Coordinator role"));
    const result = await detectClaudeAssets(teamRoot);
    expect(result.agents).toEqual([
      { name: "tech-lead", description: "Coordinator role", displayName: "Tech Lead" },
    ]);
  });

  it("recurses into subdirectories of .claude/agents", async () => {
    await writeAgent(teamRoot, "tech-lead.md", AGENT_FM("Tech Lead", "Coordinator"));
    await writeAgent(teamRoot, "core/backend-engineer.md", AGENT_FM("Backend Engineer", "Server code"));
    await writeAgent(teamRoot, "quality/code-reviewer.md", AGENT_FM("Code Reviewer", "Reviews PRs"));

    const result = await detectClaudeAssets(teamRoot);
    const names = result.agents.map((a) => a.name);
    expect(names).toContain("tech-lead");
    expect(names).toContain("backend-engineer");
    expect(names).toContain("code-reviewer");
    expect(result.agents).toHaveLength(3);
  });

  it("sorts agents alphabetically by name", async () => {
    await writeAgent(teamRoot, "z-agent.md", AGENT_FM("Z", "last"));
    await writeAgent(teamRoot, "a-agent.md", AGENT_FM("A", "first"));
    await writeAgent(teamRoot, "m-agent.md", AGENT_FM("M", "middle"));

    const result = await detectClaudeAssets(teamRoot);
    expect(result.agents.map((a) => a.name)).toEqual(["a-agent", "m-agent", "z-agent"]);
  });

  it("handles an agent with no frontmatter — keeps name, description undefined", async () => {
    await writeAgent(teamRoot, "legacy.md", "# Legacy agent\n\nbody without frontmatter\n");
    const result = await detectClaudeAssets(teamRoot);
    expect(result.agents).toEqual([
      { name: "legacy", description: undefined, displayName: undefined },
    ]);
  });

  it("lists skills with disable-model-invocation flag preserved", async () => {
    await writeSkill(teamRoot, "boss", SKILL_FM("boss", "Entry skill", true));
    await writeSkill(teamRoot, "helper", SKILL_FM("helper", "Regular skill"));

    const result = await detectClaudeAssets(teamRoot);
    expect(result.skills).toEqual([
      { name: "boss", description: "Entry skill", disableModelInvocation: true, displayName: "boss" },
      { name: "helper", description: "Regular skill", disableModelInvocation: false, displayName: "helper" },
    ]);
  });

  it("skips skill directories without SKILL.md", async () => {
    await mkdir(path.join(teamRoot, ".claude", "skills", "empty"), { recursive: true });
    await writeSkill(teamRoot, "real", SKILL_FM("real", "Has skill md"));

    const result = await detectClaudeAssets(teamRoot);
    expect(result.skills.map((s) => s.name)).toEqual(["real"]);
  });

  it("lists rules from .claude/rules, stripping .md extension", async () => {
    await writeRule(teamRoot, "fix-first.md", RULE_FM("Fix First", "Auto-fix mechanical issues"));
    await writeRule(teamRoot, "wtf-likelihood.md", RULE_FM("WTF Likelihood", "Stop-loss threshold"));

    const result = await detectClaudeAssets(teamRoot);
    expect(result.rules).toEqual([
      { name: "fix-first", description: "Auto-fix mechanical issues", displayName: "Fix First" },
      { name: "wtf-likelihood", description: "Stop-loss threshold", displayName: "WTF Likelihood" },
    ]);
  });

  it("ignores non-.md files in rules folder", async () => {
    const rulesDir = path.join(teamRoot, ".claude", "rules");
    await mkdir(rulesDir, { recursive: true });
    await writeFile(path.join(rulesDir, "README.txt"), "not a rule", "utf-8");
    await writeRule(teamRoot, "real.md", RULE_FM("Real Rule", "A real one"));

    const result = await detectClaudeAssets(teamRoot);
    expect(result.rules.map((r) => r.name)).toEqual(["real"]);
  });

  it("returns agents + skills + rules together in a full scan", async () => {
    await writeAgent(teamRoot, "tech-lead.md", AGENT_FM("Tech Lead", "Coordinator"));
    await writeAgent(teamRoot, "core/backend-engineer.md", AGENT_FM("Backend Engineer", "Server"));
    await writeSkill(teamRoot, "boss", SKILL_FM("boss", "Entry", true));
    await writeRule(teamRoot, "review.md", RULE_FM("Review", "Fix-first"));

    const result = await detectClaudeAssets(teamRoot);
    expect(result.agents).toHaveLength(2);
    expect(result.skills).toHaveLength(1);
    expect(result.rules).toHaveLength(1);
  });

  it("tolerates malformed frontmatter — file is still listed with undefined description", async () => {
    await writeAgent(teamRoot, "broken.md", "---\nname: [unclosed\n---\n\nbody");
    const result = await detectClaudeAssets(teamRoot);
    expect(result.agents).toEqual([
      { name: "broken", description: undefined, displayName: undefined },
    ]);
  });
});
