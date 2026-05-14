import { describe, it, expect } from "vitest";
import { classifyErrorMessage } from "../runner/json-stream-parser.js";

describe("classifyErrorMessage", () => {
  it("returns GENERIC for empty / whitespace input", () => {
    expect(classifyErrorMessage("")).toBe("GENERIC");
    expect(classifyErrorMessage("  ")).toBe("GENERIC");
  });

  it("returns GENERIC for an ordinary error message", () => {
    expect(classifyErrorMessage("Process exited with code 1")).toBe("GENERIC");
    expect(classifyErrorMessage("command not found: claude")).toBe("GENERIC");
  });

  it("detects common overflow phrasings (case-insensitive)", () => {
    const variants = [
      "Prompt is too long",
      "prompt is TOO long for this model",
      "400 Error: context_length_exceeded",
      "Your conversation is too long to continue.",
      "Input is too long to process.",
      "This request would exceed the maximum context length",
      "Too many tokens for this model",
      "Token limit reached for this conversation",
      "Number of tokens exceed the model's limit",
      "context window exhausted",
      "exceeded the maximum allowed tokens",
    ];
    for (const v of variants) {
      expect(classifyErrorMessage(v), `should match: ${v}`).toBe("CONTEXT_OVERFLOW");
    }
  });

  it("does not over-match on unrelated text that mentions 'token'", () => {
    // "API token" / "auth token" shouldn't flip the classifier.
    expect(classifyErrorMessage("Invalid API token provided")).toBe("GENERIC");
  });
});
