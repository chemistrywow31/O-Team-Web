import { describe, it, expect } from "vitest";
import { detectSource } from "../components/teams/UnifiedImportDialog";

/** Minimal File stub so tests don't need the Web File API. */
function zipFile(name: string): File {
  // Node 20+ provides File; fall back to a shape-compatible cast for older
  // versions to avoid forcing jsdom-specific setup in this unit test.
  const Ctor = (globalThis as { File?: typeof File }).File;
  if (Ctor) return new Ctor([new Blob([""])], name);
  return { name } as unknown as File;
}

describe("UnifiedImportDialog.detectSource", () => {
  it("returns null for empty text and no files", () => {
    expect(detectSource("", [])).toBeNull();
    expect(detectSource("   ", [])).toBeNull();
  });

  it("detects a single ZIP file", () => {
    const result = detectSource("", [zipFile("team.zip")]);
    expect(result?.kind).toBe("zip");
    if (result?.kind === "zip") {
      expect(result.files).toHaveLength(1);
      expect(result.files[0].name).toBe("team.zip");
    }
  });

  it("detects multiple ZIP files as a batch", () => {
    const files = [zipFile("a.zip"), zipFile("b.zip"), zipFile("c.zip")];
    const result = detectSource("", files);
    expect(result?.kind).toBe("zip");
    if (result?.kind === "zip") {
      expect(result.files).toHaveLength(3);
    }
  });

  it("detects an https Git URL", () => {
    const result = detectSource("https://github.com/foo/bar.git", []);
    expect(result).toEqual({ kind: "git", url: "https://github.com/foo/bar.git" });
  });

  it("detects an http Git URL", () => {
    const result = detectSource("http://internal/repo.git", []);
    expect(result?.kind).toBe("git");
  });

  it("detects an SSH Git URL", () => {
    const result = detectSource("git@github.com:foo/bar.git", []);
    expect(result?.kind).toBe("git");
  });

  it("detects a local path starting with /", () => {
    const result = detectSource("/Users/me/teams/alpha", []);
    expect(result).toEqual({ kind: "local", path: "/Users/me/teams/alpha" });
  });

  it("detects a local path starting with ~", () => {
    const result = detectSource("~/teams/alpha", []);
    expect(result).toEqual({ kind: "local", path: "~/teams/alpha" });
  });

  it("detects multi-line local paths as batch-local", () => {
    const result = detectSource("/a\n/b\n~/c", []);
    expect(result?.kind).toBe("batch-local");
    if (result?.kind === "batch-local") {
      expect(result.paths).toEqual(["/a", "/b", "~/c"]);
    }
  });

  it("returns null for ambiguous text (no scheme, no path prefix)", () => {
    expect(detectSource("github.com/foo/bar", [])).toBeNull();
    expect(detectSource("not a path", [])).toBeNull();
  });

  it("returns null when multi-line mix includes non-local entries", () => {
    expect(detectSource("/a\nhttps://example.com\n/b", [])).toBeNull();
  });

  it("files take priority over text input", () => {
    const result = detectSource("/ignored", [zipFile("win.zip")]);
    expect(result?.kind).toBe("zip");
  });
});
