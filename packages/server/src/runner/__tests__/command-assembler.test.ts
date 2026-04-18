import { describe, it, expect } from "vitest";
import {
  assembleCommand,
  promptSuffixWithContext,
  promptSuffixNoContext,
  promptSuffixLastNode,
  promptSuffixLastNodeWithContext,
  promptSuffixFollowup,
  PROMPT_SUFFIX_FOLLOWUP_LAST,
} from "../command-assembler.js";
import type { AssembledCommand } from "../command-assembler.js";

const RUN_ID = "run-001";

describe("assembleCommand", () => {
  it("returns AssembledCommand with command and fullPrompt fields", () => {
    const result: AssembledCommand = assembleCommand(RUN_ID, true);

    expect(result).toHaveProperty("command");
    expect(result).toHaveProperty("fullPrompt");
    expect(typeof result.command).toBe("string");
    expect(typeof result.fullPrompt).toBe("string");
  });

  it("returns command containing --output-format stream-json --verbose", () => {
    const { command: cmd } = assembleCommand(RUN_ID, true);

    expect(cmd).toContain("--output-format stream-json");
    expect(cmd).toContain("--verbose");
    expect(cmd).toContain("--dangerously-skip-permissions");
  });

  it("returns command starting with 'claude -p \"'", () => {
    const { command: cmd } = assembleCommand(RUN_ID, true);

    expect(cmd).toMatch(/^claude -p "/);
  });

  it("default hasUpstreamContext includes run-scoped input.md", () => {
    const { command: cmd } = assembleCommand(RUN_ID, false);

    expect(cmd).toContain(`${RUN_ID}/input.md`);
  });

  it("hasUpstreamContext=false excludes input.md and includes run-scoped output.md", () => {
    const { command: cmd } = assembleCommand(RUN_ID, false, undefined, false);

    expect(cmd).not.toContain("input.md");
    expect(cmd).toContain(`${RUN_ID}/output.md`);
  });

  it("with custom prompt prepends prompt before suffix", () => {
    const { command: cmd } = assembleCommand(RUN_ID, true, "Analyze the codebase");

    expect(cmd).toMatch(/^claude -p "/);
    expect(cmd).toContain("Analyze the codebase");
    expect(cmd).toContain(`${RUN_ID}/output.md`);
    expect(cmd).toContain("--output-format stream-json");
    expect(cmd).toContain("--verbose");
  });

  it("escapes quotes in prompt", () => {
    const { command: cmd } = assembleCommand(RUN_ID, true, 'Say "hello"');

    expect(cmd).toContain('\\"hello\\"');
  });

  it("escapes dollar signs in prompt", () => {
    const { command: cmd } = assembleCommand(RUN_ID, true, "Cost is $100");

    expect(cmd).toContain("\\$100");
  });

  it("escapes backticks in prompt", () => {
    const { command: cmd } = assembleCommand(RUN_ID, true, "Run `ls`");

    expect(cmd).toContain("\\`ls\\`");
  });

  it("prompt suffix functions produce run-scoped paths", () => {
    expect(promptSuffixWithContext(RUN_ID)).toContain(`${RUN_ID}/input.md`);
    expect(promptSuffixWithContext(RUN_ID)).toContain(`${RUN_ID}/output.md`);
    expect(promptSuffixNoContext(RUN_ID)).not.toContain("input.md");
    expect(promptSuffixNoContext(RUN_ID)).toContain(`${RUN_ID}/output.md`);
  });

  describe("context separation — teams do normal work + handoff", () => {
    it("non-last node suffix instructs doing normal work AND writing run-scoped output.md", () => {
      expect(promptSuffixNoContext(RUN_ID)).toContain("Do your work as you normally would");
      expect(promptSuffixNoContext(RUN_ID)).toContain(`${RUN_ID}/output.md`);
      expect(promptSuffixWithContext(RUN_ID)).toContain("Do your work as you normally would");
      expect(promptSuffixWithContext(RUN_ID)).toContain(`${RUN_ID}/output.md`);
    });

    it("last node suffix instructs doing normal work WITHOUT output.md", () => {
      expect(promptSuffixLastNode()).toContain("Do your work as you normally would");
      expect(promptSuffixLastNode()).not.toContain("output.md");
      expect(promptSuffixLastNodeWithContext(RUN_ID)).toContain("Do your work as you normally would");
      expect(promptSuffixLastNodeWithContext(RUN_ID)).not.toContain("output.md");
      expect(promptSuffixLastNodeWithContext(RUN_ID)).toContain(`${RUN_ID}/input.md`);
    });
  });

  describe("isLastNode parameter", () => {
    it("isLastNode=true without upstream excludes output.md", () => {
      const { command: cmd } = assembleCommand(RUN_ID, false, "Do something", false, true);

      expect(cmd).toContain("Do something");
      expect(cmd).not.toContain("output.md");
      expect(cmd).not.toContain("input.md");
    });

    it("isLastNode=true with upstream includes run-scoped input.md but not output.md", () => {
      const { command: cmd } = assembleCommand(RUN_ID, false, "Do something", true, true);

      expect(cmd).toContain("Do something");
      expect(cmd).toContain(`${RUN_ID}/input.md`);
      expect(cmd).not.toContain("output.md");
    });

    it("isLastNode=false (default) includes run-scoped output.md", () => {
      const { command: cmd } = assembleCommand(RUN_ID, false, "Do something", false, false);

      expect(cmd).toContain("Do something");
      expect(cmd).toContain(`${RUN_ID}/output.md`);
    });
  });

  describe("isFollowUp parameter", () => {
    it("follow-up for non-last node includes lighter run-scoped output.md update suffix", () => {
      const { command: cmd } = assembleCommand(RUN_ID, false, "Fix the bug", true, false, true);

      expect(cmd).toContain("Fix the bug");
      expect(cmd).toContain("update");
      expect(cmd).toContain(`${RUN_ID}/output.md`);
      expect(cmd).not.toContain("Do your work as you normally would");
    });

    it("follow-up for last node has no suffix — just the prompt", () => {
      const { command: cmd } = assembleCommand(RUN_ID, false, "Fix the bug", true, true, true);

      expect(cmd).toContain("Fix the bug");
      expect(cmd).not.toContain("output.md");
      expect(cmd).not.toContain("Do your work");
    });

    it("promptSuffixFollowup mentions run-scoped output.md", () => {
      expect(promptSuffixFollowup(RUN_ID)).toContain(`${RUN_ID}/output.md`);
    });

    it("PROMPT_SUFFIX_FOLLOWUP_LAST is empty", () => {
      expect(PROMPT_SUFFIX_FOLLOWUP_LAST).toBe("");
    });
  });

  describe("run isolation — different runIds produce different paths", () => {
    it("two different runIds produce commands with different paths", () => {
      const { command: cmdA } = assembleCommand("run-aaa", false, "Do work", false);
      const { command: cmdB } = assembleCommand("run-bbb", false, "Do work", false);

      expect(cmdA).toContain("run-aaa/output.md");
      expect(cmdB).toContain("run-bbb/output.md");
      expect(cmdA).not.toContain("run-bbb");
      expect(cmdB).not.toContain("run-aaa");
    });
  });

  describe("fullPrompt field", () => {
    it("fullPrompt contains raw user prompt without shell escaping", () => {
      const result = assembleCommand(RUN_ID, true, 'Say "hello" and use $var');

      // command should have escaped characters
      expect(result.command).toContain('\\"hello\\"');
      expect(result.command).toContain("\\$var");

      // fullPrompt should have raw unescaped characters
      expect(result.fullPrompt).toContain('Say "hello" and use $var');
      expect(result.fullPrompt).not.toContain('\\"');
      expect(result.fullPrompt).not.toContain("\\$");
    });

    it("fullPrompt for follow-up contains follow-up suffix", () => {
      const result = assembleCommand(RUN_ID, false, "Fix the bug", true, false, true);

      expect(result.fullPrompt).toContain("Fix the bug");
      expect(result.fullPrompt).toContain("update");
      expect(result.fullPrompt).toContain(`${RUN_ID}/output.md`);
    });

    it("fullPrompt for last node does NOT contain output.md instruction", () => {
      const result = assembleCommand(RUN_ID, false, "Do something", false, true);

      expect(result.fullPrompt).toContain("Do something");
      expect(result.fullPrompt).not.toContain("output.md");
    });

    it("fullPrompt with empty prompt returns just the suffix", () => {
      const result = assembleCommand(RUN_ID, true, "");

      // Should contain the suffix (do work + output.md instruction)
      expect(result.fullPrompt).toContain("Do your work as you normally would");
      expect(result.fullPrompt).toContain(`${RUN_ID}/output.md`);
    });

    it("fullPrompt with no prompt arg returns just the suffix", () => {
      const result = assembleCommand(RUN_ID, true);

      expect(result.fullPrompt).toContain("Do your work as you normally would");
    });
  });
});
