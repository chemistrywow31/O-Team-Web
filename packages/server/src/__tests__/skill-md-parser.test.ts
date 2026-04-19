import { describe, it, expect } from "vitest";
import { parseSkillFrontmatter, hasDisableModelInvocation } from "../utils/skill-md-parser.js";

describe("skill-md-parser", () => {
  describe("parseSkillFrontmatter", () => {
    it("parses valid frontmatter with disable-model-invocation: true", () => {
      const content = [
        "---",
        "name: Boss",
        "description: Entry skill",
        "disable-model-invocation: true",
        'allowed-tools: ["Agent"]',
        "---",
        "",
        "# Boss",
      ].join("\n");
      const fm = parseSkillFrontmatter(content);
      expect(fm).not.toBeNull();
      expect(fm?.name).toBe("Boss");
      expect(fm?.["disable-model-invocation"]).toBe(true);
      expect(hasDisableModelInvocation(fm)).toBe(true);
    });

    it("returns null when frontmatter is absent", () => {
      const content = "# Just a markdown heading\n\nBody text.";
      expect(parseSkillFrontmatter(content)).toBeNull();
    });

    it("returns null for malformed YAML", () => {
      const content = "---\nname: [unclosed\n---\n\nbody";
      expect(parseSkillFrontmatter(content)).toBeNull();
    });

    it("returns null for empty file", () => {
      expect(parseSkillFrontmatter("")).toBeNull();
    });

    it("treats string 'true' as NOT boolean true", () => {
      const content = "---\ndisable-model-invocation: 'true'\n---\n";
      const fm = parseSkillFrontmatter(content);
      expect(fm).not.toBeNull();
      expect(hasDisableModelInvocation(fm)).toBe(false);
    });

    it("treats missing disable-model-invocation as false", () => {
      const content = "---\nname: Foo\n---\n";
      const fm = parseSkillFrontmatter(content);
      expect(hasDisableModelInvocation(fm)).toBe(false);
    });

    it("handles CRLF line endings", () => {
      const content = "---\r\nname: Boss\r\ndisable-model-invocation: true\r\n---\r\nbody";
      const fm = parseSkillFrontmatter(content);
      expect(fm?.name).toBe("Boss");
      expect(hasDisableModelInvocation(fm)).toBe(true);
    });
  });
});
