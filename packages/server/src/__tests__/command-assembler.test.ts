import { describe, it, expect } from "vitest";
import {
  assembleCommand,
  promptSuffixWithContext,
  promptSuffixNoContext,
  promptSuffixLastNode,
  promptSuffixLastNodeWithContext,
  RUNNER_ALLOWED_TOOLS,
} from "../runner/command-assembler.js";

const RUN_ID = "run-test-001";

describe("command-assembler", () => {
  describe("prompt suffix functions", () => {
    it("WITH_CONTEXT contains run-scoped input.md and output.md", () => {
      expect(promptSuffixWithContext(RUN_ID)).toContain(`${RUN_ID}/input.md`);
      expect(promptSuffixWithContext(RUN_ID)).toContain(`${RUN_ID}/output.md`);
    });

    it("NO_CONTEXT does NOT contain input.md but has run-scoped output.md", () => {
      expect(promptSuffixNoContext(RUN_ID)).not.toContain("input.md");
      expect(promptSuffixNoContext(RUN_ID)).toContain(`${RUN_ID}/output.md`);
    });

    it("LAST_NODE does NOT contain output.md", () => {
      expect(promptSuffixLastNode()).not.toContain("output.md");
      expect(promptSuffixLastNode()).toContain("Do your work");
    });

    it("LAST_NODE_WITH_CONTEXT has run-scoped input.md but no output.md", () => {
      expect(promptSuffixLastNodeWithContext(RUN_ID)).toContain(`${RUN_ID}/input.md`);
      expect(promptSuffixLastNodeWithContext(RUN_ID)).not.toContain("output.md");
    });
  });

  describe("assembleCommand", () => {
    it("includes run-scoped input.md when hasUpstreamContext is true (default)", () => {
      const { command: result } = assembleCommand(RUN_ID, true);
      expect(result).toMatch(/^claude -p "/);
      expect(result).toContain(`${RUN_ID}/input.md`);
      expect(result).toContain(`${RUN_ID}/output.md`);
      expect(result).toContain("--output-format stream-json");
      expect(result).toContain("--verbose");
      expect(result).toContain("--dangerously-skip-permissions");
    });

    it("declares bypass permission flags + allowedTools so third-party 'ask' lists cannot block non-interactive runs", () => {
      const { command: result } = assembleCommand(RUN_ID, true);
      expect(result).toContain("--permission-mode bypassPermissions");
      expect(result).toContain("--allowedTools");
      // Tools that are commonly in a project's `ask` bucket must be
      // explicitly re-allowed on the CLI — CLI flags override settings.json.
      for (const tool of ["Write", "Edit", "Agent", "Task", "Bash"]) {
        expect(RUNNER_ALLOWED_TOOLS).toContain(tool);
        expect(result).toContain(`"${tool}"`);
      }
    });

    it("excludes input.md when hasUpstreamContext is false", () => {
      const { command: result } = assembleCommand(RUN_ID, false, undefined, false);
      expect(result).toMatch(/^claude -p "/);
      expect(result).not.toContain("input.md");
      expect(result).toContain(`${RUN_ID}/output.md`);
      expect(result).toContain("--output-format stream-json");
    });

    it("prepends user prompt before suffix", () => {
      const { command: result } = assembleCommand(RUN_ID, false, "Research AI trends");
      expect(result).toContain("Research AI trends");
      expect(result).toContain(`${RUN_ID}/output.md`);
    });

    it("uses no-context suffix for first node with prompt", () => {
      const { command: result } = assembleCommand(RUN_ID, false, "Research AI", false);
      expect(result).toContain("Research AI");
      expect(result).not.toContain("input.md");
      expect(result).toContain(`${RUN_ID}/output.md`);
    });

    it("last node excludes output.md from command", () => {
      const { command: result } = assembleCommand(RUN_ID, false, "Final review", true, true);
      expect(result).toContain("Final review");
      expect(result).toContain(`${RUN_ID}/input.md`);
      expect(result).not.toContain("output.md");
    });
  });

  describe("entry-skill prefix", () => {
    it("prepends /<entrySkill> before user prompt when entrySkill is set", () => {
      const { fullPrompt } = assembleCommand(RUN_ID, false, "Implement login", true, false, false, {
        entrySkill: "boss",
      });
      expect(fullPrompt.startsWith("/boss Implement login\n\n")).toBe(true);
    });

    it("emits /<entrySkill> alone when user prompt is empty", () => {
      const { fullPrompt } = assembleCommand(RUN_ID, false, "", true, false, false, {
        entrySkill: "boss",
      });
      expect(fullPrompt.startsWith("/boss\n\n")).toBe(true);
      expect(fullPrompt).not.toMatch(/^\/boss /);
    });

    it("supports branded aliases such as /levi", () => {
      const { fullPrompt } = assembleCommand(RUN_ID, false, "Analyze market", false, false, false, {
        entrySkill: "levi",
      });
      expect(fullPrompt.startsWith("/levi Analyze market\n\n")).toBe(true);
    });

    it("treats null/undefined/empty entrySkill as legacy (no prefix)", () => {
      const { fullPrompt: nullCase } = assembleCommand(RUN_ID, false, "Do it", true, false, false, {
        entrySkill: null,
      });
      const { fullPrompt: emptyCase } = assembleCommand(RUN_ID, false, "Do it", true, false, false, {
        entrySkill: "",
      });
      const { fullPrompt: omittedCase } = assembleCommand(RUN_ID, false, "Do it", true, false, false);
      expect(nullCase).toBe(omittedCase);
      expect(emptyCase).toBe(omittedCase);
      expect(nullCase.startsWith("Do it\n\n")).toBe(true);
      // The legacy output has `/input.md` and `/output.md` paths but NEVER a leading slash-command
      expect(nullCase.split("\n")[0]).toBe("Do it");
    });

    it("preserves byte-for-byte output with legacy callers when entrySkill omitted", () => {
      const withOptions = assembleCommand(RUN_ID, false, "Legacy prompt", true, false, false, {});
      const withoutOptions = assembleCommand(RUN_ID, false, "Legacy prompt", true, false, false);
      expect(withOptions.fullPrompt).toBe(withoutOptions.fullPrompt);
      expect(withOptions.command).toBe(withoutOptions.command);
    });

    it("applies prefix to follow-up prompts too", () => {
      const { fullPrompt } = assembleCommand(RUN_ID, false, "Extra note", true, false, true, {
        entrySkill: "boss",
      });
      expect(fullPrompt.startsWith("/boss Extra note")).toBe(true);
    });

    it("applies prefix to last-node prompts too", () => {
      const { fullPrompt } = assembleCommand(RUN_ID, false, "Wrap up", true, true, false, {
        entrySkill: "boss",
      });
      expect(fullPrompt.startsWith("/boss Wrap up\n\n")).toBe(true);
      expect(fullPrompt).not.toContain("output.md");
    });

    it("trims whitespace from entrySkill and user prompt", () => {
      const { fullPrompt } = assembleCommand(RUN_ID, false, "  Do it  ", true, false, false, {
        entrySkill: "  boss  ",
      });
      expect(fullPrompt.startsWith("/boss Do it\n\n")).toBe(true);
    });

    it("still works with model flag forwarded", () => {
      const { command } = assembleCommand(RUN_ID, false, "Go", true, false, false, {
        entrySkill: "boss",
        model: "claude-opus-4-7",
      });
      expect(command).toContain("/boss Go");
      expect(command).toContain("--model claude-opus-4-7");
    });
  });

  describe("prompt-node branch", () => {
    it("passes an already-expanded prompt through verbatim with no slash-skill prefix", () => {
      // Mirrors the runner's prompt-node path: expandNodeRefs has already
      // substituted `{{node:01-research}}` with the upstream output, and
      // resolveEntrySkill returned null, so assembleCommand is called with a
      // raw body and no entrySkill. The assembled command must carry the
      // expanded text untouched and must not invoke a coordinator skill.
      const expanded = "Summarize this: Alpha Beta Gamma";
      const { fullPrompt, command } = assembleCommand(
        RUN_ID,
        false,
        expanded,
        true,
        false,
        false,
      );

      expect(fullPrompt.startsWith(`${expanded}\n\n`)).toBe(true);
      expect(fullPrompt).not.toMatch(/^\//);
      expect(command).toContain(expanded);
      expect(command).not.toMatch(/"\/[a-z]/);
      expect(fullPrompt).toContain(`${RUN_ID}/input.md`);
      expect(fullPrompt).toContain(`${RUN_ID}/output.md`);
    });
  });
});
