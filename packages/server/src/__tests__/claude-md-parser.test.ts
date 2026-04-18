import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseName, parsePreview, countAgents } from "../utils/claude-md-parser.js";

vi.mock("fs/promises", () => ({
  default: {
    readdir: vi.fn(),
    access: vi.fn(),
  },
  readdir: vi.fn(),
  access: vi.fn(),
}));

import { readdir, access } from "fs/promises";

const mockReaddir = readdir as ReturnType<typeof vi.fn>;
const mockAccess = access as ReturnType<typeof vi.fn>;

describe("parseName", () => {
  it("extracts H1 from first line", () => {
    expect(parseName("# My Team\n\nDescription")).toBe("My Team");
  });

  it("finds H1 within first 10 lines even if not first line", () => {
    const content = "\n\n# Late Header\nSome text";
    expect(parseName(content)).toBe("Late Header");
  });

  it("returns null when no H1 found in content", () => {
    expect(parseName("No header here")).toBeNull();
  });

  it("returns the first H1 when multiple headings exist", () => {
    expect(parseName("## Not H1\n# Actual H1")).toBe("Actual H1");
  });

  it("ignores H1 headers beyond line 10", () => {
    const lines = Array(10).fill("no heading");
    lines.push("# Too Late");
    expect(parseName(lines.join("\n"))).toBeNull();
  });

  it("trims whitespace from extracted H1 text", () => {
    expect(parseName("#   Spaced Title   \n")).toBe("Spaced Title");
  });
});

describe("parsePreview", () => {
  it("returns first 500 chars for long content", () => {
    const content = "x".repeat(1000);
    const result = parsePreview(content);
    expect(result.length).toBe(500);
    expect(result).toBe("x".repeat(500));
  });

  it("returns full content if shorter than 500 chars", () => {
    const content = "Short content";
    expect(parsePreview(content)).toBe("Short content");
  });

  it("returns empty string for empty input", () => {
    expect(parsePreview("")).toBe("");
  });
});

describe("countAgents", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("counts .md files recursively under .claude/agents/", async () => {
    mockAccess.mockResolvedValue(undefined); // directory exists
    mockReaddir.mockResolvedValue([
      { name: "tech-lead.md", isFile: () => true, isDirectory: () => false },
      { name: "core", isFile: () => false, isDirectory: () => true },
      { name: "backend-engineer.md", isFile: () => true, isDirectory: () => false },
      { name: "frontend-engineer.md", isFile: () => true, isDirectory: () => false },
    ]);

    const count = await countAgents("/tmp/team-dir");
    expect(count).toBe(3);
  });

  it("returns 0 when .claude/agents/ does not exist", async () => {
    mockAccess.mockRejectedValue(new Error("ENOENT"));

    const count = await countAgents("/tmp/team-dir");
    expect(count).toBe(0);
  });

  it("ignores non-.md files", async () => {
    mockAccess.mockResolvedValue(undefined);
    mockReaddir.mockResolvedValue([
      { name: "readme.txt", isFile: () => true, isDirectory: () => false },
      { name: "config.json", isFile: () => true, isDirectory: () => false },
      { name: "agent.md", isFile: () => true, isDirectory: () => false },
    ]);

    const count = await countAgents("/tmp/team-dir");
    expect(count).toBe(1);
  });
});
