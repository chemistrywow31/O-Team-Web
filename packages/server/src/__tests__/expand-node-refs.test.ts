import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, mkdir, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { expandNodeRefs } from "../runner/command-assembler.js";
import type { PriorNodeRef } from "../runner/command-assembler.js";

const RUN_ID = "run-ref-test";

/**
 * Create a temp working directory for a node and write its output.md at
 * `<workingDir>/<runId>/output.md`. Returns the workingDir path so callers
 * can build `PriorNodeRef` objects.
 */
async function makePriorNode(
  base: string,
  id: string,
  content: string,
): Promise<string> {
  const workingDir = path.join(base, id);
  await mkdir(path.join(workingDir, RUN_ID), { recursive: true });
  await writeFile(path.join(workingDir, RUN_ID, "output.md"), content, "utf-8");
  return workingDir;
}

describe("expandNodeRefs", () => {
  let base: string;

  beforeEach(async () => {
    base = await mkdtemp(path.join(tmpdir(), "oteam-refs-"));
  });

  afterEach(async () => {
    await rm(base, { recursive: true, force: true });
  });

  it("returns prompt unchanged when there are no {{...}} tokens", async () => {
    const result = await expandNodeRefs("no refs here", RUN_ID, []);
    expect(result).toBe("no refs here");
  });

  it("returns prompt unchanged when it's empty", async () => {
    expect(await expandNodeRefs("", RUN_ID, [])).toBe("");
  });

  it("expands {{node:<id>}} with the referenced node's output.md wrapped in <output> tag", async () => {
    const workingDir = await makePriorNode(base, "scout", "Scout findings: market is growing.");
    const priors: PriorNodeRef[] = [{ id: "scout", workingDir, label: "Scout" }];

    const out = await expandNodeRefs("Based on {{node:scout}} draft a plan.", RUN_ID, priors);

    expect(out).toContain('<output id="scout">');
    expect(out).toContain("Scout findings: market is growing.");
    expect(out).toContain("</output>");
    expect(out.startsWith("Based on ")).toBe(true);
    expect(out.endsWith(" draft a plan.")).toBe(true);
  });

  it("falls back to the node's label when id doesn't match", async () => {
    const workingDir = await makePriorNode(base, "n-abc123", "labelled content");
    const priors: PriorNodeRef[] = [{ id: "n-abc123", workingDir, label: "Scout" }];

    const out = await expandNodeRefs("ref: {{node:Scout}}", RUN_ID, priors);

    expect(out).toContain('<output id="n-abc123">');
    expect(out).toContain("labelled content");
  });

  it("expands {{step:N}} by 1-based index into the prior-nodes list", async () => {
    const wdA = await makePriorNode(base, "a", "first output");
    const wdB = await makePriorNode(base, "b", "second output");
    const priors: PriorNodeRef[] = [
      { id: "a", workingDir: wdA },
      { id: "b", workingDir: wdB },
    ];

    const out = await expandNodeRefs(
      "step1: {{step:1}}\nstep2: {{step:2}}",
      RUN_ID,
      priors,
    );

    expect(out).toContain('<output id="a">');
    expect(out).toContain("first output");
    expect(out).toContain('<output id="b">');
    expect(out).toContain("second output");
  });

  it("supports mixed {{node:...}} and {{step:N}} in the same prompt", async () => {
    const wd = await makePriorNode(base, "research", "facts");
    const priors: PriorNodeRef[] = [{ id: "research", workingDir: wd, label: "research" }];

    const out = await expandNodeRefs(
      "A: {{node:research}} B: {{step:1}}",
      RUN_ID,
      priors,
    );

    const outputTagCount = (out.match(/<output id="research">/g) ?? []).length;
    expect(outputTagCount).toBe(2);
  });

  it("emits a not_yet_available sentinel for {{node:<id>}} when the id is not in priorNodes", async () => {
    const out = await expandNodeRefs("see {{node:ghost}}", RUN_ID, []);
    expect(out).toBe('see <output ref="ghost" status="not_yet_available"/>');
  });

  it("emits a not_yet_available sentinel for {{step:N}} when N is out of range", async () => {
    const wd = await makePriorNode(base, "only", "data");
    const priors: PriorNodeRef[] = [{ id: "only", workingDir: wd }];

    const out = await expandNodeRefs(
      "see {{step:2}} and {{step:99}}",
      RUN_ID,
      priors,
    );

    expect(out).toContain('<output ref="step:2" status="not_yet_available"/>');
    expect(out).toContain('<output ref="step:99" status="not_yet_available"/>');
  });

  it("emits a read_error sentinel when the referenced node's output.md is missing", async () => {
    const workingDir = path.join(base, "nofile");
    await mkdir(workingDir, { recursive: true });
    const priors: PriorNodeRef[] = [{ id: "nofile", workingDir }];

    const out = await expandNodeRefs("x {{node:nofile}}", RUN_ID, priors);
    expect(out).toBe('x <output id="nofile" status="read_error"/>');
  });

  it("deduplicates filesystem reads when the same ref appears multiple times", async () => {
    const wd = await makePriorNode(base, "dup", "body");
    const priors: PriorNodeRef[] = [{ id: "dup", workingDir: wd }];

    const out = await expandNodeRefs("{{node:dup}} {{node:dup}} {{step:1}}", RUN_ID, priors);

    // All three tokens should expand, and all three instances should render
    // the same content — the test exercises the dedup path without breaking
    // other tokens.
    const matches = out.match(/<output id="dup">/g) ?? [];
    expect(matches.length).toBe(3);
  });

  it("tolerates whitespace inside the braces", async () => {
    const wd = await makePriorNode(base, "padded", "x");
    const priors: PriorNodeRef[] = [{ id: "padded", workingDir: wd }];

    const out = await expandNodeRefs(
      "a {{  node  :  padded  }} b {{ step : 1 }}",
      RUN_ID,
      priors,
    );

    const matches = out.match(/<output id="padded">/g) ?? [];
    expect(matches.length).toBe(2);
  });
});
