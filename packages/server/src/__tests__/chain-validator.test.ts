import { describe, it, expect } from "vitest";
import { validateChainSteps } from "../services/chain-validator.js";
import { importPipelineYaml } from "../services/chain-importer.js";

describe("validateChainSteps", () => {
  it("passes a well-formed chain", () => {
    const r = validateChainSteps("my-chain", [
      { title: "Research", prompt: "look up things" },
      { title: "Analyze", prompt: "analyze {{node:01-research}}" },
    ]);
    expect(r.ok).toBe(true);
    expect(r.issues).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it("blocks on empty name", () => {
    const r = validateChainSteps("", [{ title: "t", prompt: "x" }]);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === "NAME_REQUIRED")).toBe(true);
  });

  it("blocks on empty steps array", () => {
    const r = validateChainSteps("name", []);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === "NO_STEPS")).toBe(true);
  });

  it("blocks on empty prompt", () => {
    const r = validateChainSteps("n", [
      { title: "x", prompt: "ok" },
      { title: "y", prompt: "   " },
    ]);
    expect(r.ok).toBe(false);
    const bad = r.issues.find((i) => i.code === "EMPTY_PROMPT");
    expect(bad?.stepIndex).toBe(1);
  });

  it("keeps duplicate titles separate via NN prefix", () => {
    // The validator recomputes IDs from position — identical titles at
    // different positions cannot collide because the NN prefix always differs.
    const r = validateChainSteps("n", [
      { title: "Research", prompt: "a" },
      { title: "Research", prompt: "b" },
    ]);
    expect(r.ok).toBe(true);
  });

  it("skips NAME_REQUIRED when requireName option is false", () => {
    const r = validateChainSteps("", [{ title: "t", prompt: "x" }], {
      requireName: false,
    });
    expect(r.ok).toBe(true);
    expect(r.issues.some((i) => i.code === "NAME_REQUIRED")).toBe(false);
  });

  it("blocks on invalid effort", () => {
    const r = validateChainSteps("n", [
      { title: "t", prompt: "x", effort: "insane" as never },
    ]);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === "INVALID_EFFORT")).toBe(true);
  });

  it("warns on unknown node ref", () => {
    const r = validateChainSteps("n", [
      { title: "Research", prompt: "based on {{node:99-ghost}}" },
    ]);
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.code === "UNKNOWN_REF")).toBe(true);
  });

  it("warns on forward / self reference", () => {
    const r = validateChainSteps("n", [
      { title: "Research", prompt: "referencing self {{node:01-research}}" },
      { title: "Analyze", prompt: "ok" },
    ]);
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.code === "FORWARD_REF")).toBe(true);
  });
});

describe("importPipelineYaml", () => {
  it("converts a minimal prompt-only pipeline", () => {
    const yaml = `
version: "1"
name: Quick Analysis
nodes:
  - id: 01-research
    mode: auto
    prompt: |
      You are a researcher. Summarize the topic.
  - id: 02-analyze
    mode: gate
    prompt: |
      Analyze {{node:01-research}}.
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(true);
    expect(r.name).toBe("Quick Analysis");
    expect(r.steps).toHaveLength(2);
    expect(r.steps[0].title).toBe("research");
    expect(r.steps[1].prompt).toContain("{{node:01-research}}");
  });

  it("rejects team nodes", () => {
    const yaml = `
name: Mixed
nodes:
  - id: 01-team
    team: some-team
    team_path: /abs/path
    mode: auto
    prompt: hi
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues.some((i) => i.code === "TEAM_NODE")).toBe(true);
  });

  it("rejects prompt_file when no inline prompt is present", () => {
    const yaml = `
nodes:
  - id: 01-a
    mode: auto
    prompt_file: ./a.md
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues.some((i) => i.code === "PROMPT_FILE_UNSUPPORTED")).toBe(
      true,
    );
  });

  it("accepts prompt_file alongside inline prompt, warns that prompt_file is ignored", () => {
    const yaml = `
nodes:
  - id: 01-a
    mode: auto
    prompt: inline wins
    prompt_file: ./ignored.md
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(true);
    expect(r.validation.warnings.some((w) => w.code === "PROMPT_FILE_IGNORED")).toBe(
      true,
    );
    expect(r.steps[0].prompt).toBe("inline wins");
  });

  it("warns when unsupported CLI fields are present", () => {
    const yaml = `
nodes:
  - id: 01-a
    prompt: hi
    identity: "You are ..."
    rules: ["./r.md"]
    timeout: 1800
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(true);
    const ignored = r.validation.warnings.filter((w) => w.code === "FIELD_IGNORED");
    expect(ignored.map((w) => w.message)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("identity"),
        expect.stringContaining("rules"),
        expect.stringContaining("timeout"),
      ]),
    );
  });

  it("blocks when YAML exceeds the byte cap", () => {
    const huge =
      "nodes:\n" +
      Array.from({ length: 5 }, (_, i) => `  - id: n${i}\n    prompt: "${"x".repeat(60000)}"\n`).join("");
    const r = importPipelineYaml(huge);
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues[0].code).toBe("YAML_TOO_LARGE");
  });

  it("blocks when node count exceeds the limit", () => {
    const many =
      "nodes:\n" +
      Array.from(
        { length: 101 },
        (_, i) => `  - id: n${i}\n    prompt: "hi"\n`,
      ).join("");
    const r = importPipelineYaml(many);
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues[0].code).toBe("TOO_MANY_NODES");
  });

  it("blocks on invalid YAML syntax", () => {
    const r = importPipelineYaml("nodes:\n  - id: [unbalanced");
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues[0].code).toBe("INVALID_YAML");
  });

  it("blocks on empty input", () => {
    const r = importPipelineYaml("   \n\n  ");
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues[0].code).toBe("EMPTY_INPUT");
  });

  it("blocks on missing nodes array", () => {
    const r = importPipelineYaml("version: '1'\nname: x");
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues[0].code).toBe("NO_STEPS");
  });

  it("warns on unknown version", () => {
    const yaml = `
version: "99"
nodes:
  - id: 01-a
    prompt: hi
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.warnings.some((w) => w.code === "VERSION_MISMATCH")).toBe(
      true,
    );
  });

  it("prefers override name over yaml name", () => {
    const yaml = `
name: Original
nodes:
  - id: 01-a
    prompt: hi
`;
    const r = importPipelineYaml(yaml, "My Override");
    expect(r.name).toBe("My Override");
  });

  it("extracts H1 from prompt as title when available", () => {
    const yaml = `
nodes:
  - id: 01-x
    prompt: |
      # Deep Research

      body
`;
    const r = importPipelineYaml(yaml);
    expect(r.steps[0].title).toBe("Deep Research");
  });

  it("preserves model and effort from yaml", () => {
    const yaml = `
nodes:
  - id: 01-a
    prompt: a
    model: claude-opus-4-7
    effort: high
  - id: 02-b
    prompt: b
    effort: medium
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(true);
    expect(r.steps[0].model).toBe("claude-opus-4-7");
    expect(r.steps[0].effort).toBe("high");
    expect(r.steps[1].effort).toBe("medium");
    expect(r.steps[1].model).toBeUndefined();
  });

  it("flags invalid effort in yaml", () => {
    const yaml = `
nodes:
  - id: 01-a
    prompt: a
    effort: insane
`;
    const r = importPipelineYaml(yaml);
    expect(r.validation.ok).toBe(false);
    expect(r.validation.issues.some((i) => i.code === "INVALID_EFFORT")).toBe(true);
  });
});
