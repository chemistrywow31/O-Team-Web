import { describe, it, expect } from "vitest";
import {
  assembleCommand,
  promptSuffixWithContext,
  promptSuffixNoContext,
  promptSuffixLastNode,
  promptSuffixLastNodeWithContext,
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
});
