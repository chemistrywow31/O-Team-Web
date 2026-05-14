import { describe, it, expect } from "vitest";
import { isPromptNode, PROMPT_SENTINEL } from "../runner/prompt-node.js";

describe("isPromptNode", () => {
  it("returns true when teamSlug equals the sentinel", () => {
    expect(isPromptNode({ teamSlug: PROMPT_SENTINEL })).toBe(true);
  });

  it("returns true when teamId equals the sentinel", () => {
    expect(isPromptNode({ teamId: PROMPT_SENTINEL })).toBe(true);
  });

  it("returns true when both sentinel values are set", () => {
    expect(
      isPromptNode({ teamId: PROMPT_SENTINEL, teamSlug: PROMPT_SENTINEL }),
    ).toBe(true);
  });

  it("returns false for a regular team node", () => {
    expect(isPromptNode({ teamId: "abc123", teamSlug: "scout" })).toBe(false);
  });

  it("returns false for a node missing both fields", () => {
    expect(isPromptNode({})).toBe(false);
  });

  it("returns false for null / undefined input", () => {
    expect(isPromptNode(null)).toBe(false);
    expect(isPromptNode(undefined)).toBe(false);
  });

  it("returns false for empty strings", () => {
    expect(isPromptNode({ teamId: "", teamSlug: "" })).toBe(false);
  });

  it("sentinel constant is stable", () => {
    expect(PROMPT_SENTINEL).toBe("__prompt__");
  });
});
