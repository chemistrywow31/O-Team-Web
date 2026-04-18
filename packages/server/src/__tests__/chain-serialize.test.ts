import { describe, it, expect } from "vitest";
import {
  serializeChain,
  parseChain,
  computeStepId,
  extractNodeRefs,
} from "../services/chain-service.js";

describe("serializeChain", () => {
  it("emits CLI-compatible single-file format", () => {
    const md = serializeChain([
      { title: "Research", prompt: "Investigate the topic." },
      { title: "Draft", prompt: "Write a draft." },
      { title: "Review", prompt: "Review the draft." },
    ]);
    expect(md).toBe(
      "# Research\n\nInvestigate the topic.\n\n---\n\n" +
        "# Draft\n\nWrite a draft.\n\n---\n\n" +
        "# Review\n\nReview the draft.\n",
    );
  });

  it("defaults missing titles to step number", () => {
    const md = serializeChain([
      { title: "", prompt: "a" },
      { title: "  ", prompt: "b" },
    ]);
    expect(md).toBe("# 1\n\na\n\n---\n\n# 2\n\nb\n");
  });

  it("trims prompt whitespace", () => {
    const md = serializeChain([{ title: "t", prompt: "  hello  \n" }]);
    expect(md).toBe("# t\n\nhello\n");
  });
});

describe("parseChain", () => {
  it("parses sections and assigns stable step ids", () => {
    const md =
      "# Research Report\n\nfirst body\n\n---\n\n# Analyze\n\nsecond body";
    expect(parseChain(md)).toEqual([
      { id: "01-research-report", title: "Research Report", prompt: "first body" },
      { id: "02-analyze", title: "Analyze", prompt: "second body" },
    ]);
  });

  it("falls back to step number title and id when no heading", () => {
    const md = "just a prompt\n\n---\n\nanother one";
    expect(parseChain(md)).toEqual([
      { id: "01-1", title: "1", prompt: "just a prompt" },
      { id: "02-2", title: "2", prompt: "another one" },
    ]);
  });

  it("ignores YAML frontmatter at top of file", () => {
    const md = "---\nkey: value\n---\n# S1\n\nbody";
    expect(parseChain(md)).toEqual([
      { id: "01-s1", title: "S1", prompt: "body" },
    ]);
  });

  it("serialize + parse round-trip preserves titles and bodies", () => {
    const steps = [
      { title: "Explore", prompt: "look around\nmultiple lines" },
      { title: "Plan", prompt: "decide what to do" },
    ];
    const md = serializeChain(steps);
    const parsed = parseChain(md);
    expect(parsed.map((p) => ({ title: p.title, prompt: p.prompt }))).toEqual(
      steps,
    );
  });
});

describe("computeStepId", () => {
  it("matches CLI slugify for multi-word titles", () => {
    expect(computeStepId(0, "Research Report")).toBe("01-research-report");
  });

  it("strips non-alphanumeric characters using CLI rules", () => {
    expect(computeStepId(4, "Hello, World!")).toBe("05-hello-world");
  });

  it("pads index to two digits", () => {
    expect(computeStepId(9, "x")).toBe("10-x");
  });

  it("falls back to step placeholder for empty slug", () => {
    expect(computeStepId(2, "!!!")).toBe("03-step");
  });
});

describe("extractNodeRefs", () => {
  it("returns empty array when no refs", () => {
    expect(extractNodeRefs("just text")).toEqual([]);
  });

  it("extracts ids from {{node:id}} tags", () => {
    const out = extractNodeRefs(
      "See {{node:01-research}} and {{ node:02-analyze }} plus {{node:01-research}}",
    );
    expect(out).toEqual(["01-research", "02-analyze"]);
  });

  it("allows dots, underscores and hyphens in ids", () => {
    expect(extractNodeRefs("{{node:foo_bar.baz-1}}")).toEqual(["foo_bar.baz-1"]);
  });
});
