import { describe, it, expect } from "vitest";
import AdmZip from "adm-zip";
import { validateZip } from "../services/zip-validator.js";
import type { ZipValidationResult } from "../services/zip-validator.js";

/**
 * Helper to create a valid ZIP buffer with CLAUDE.md at root.
 */
function createValidZip(): Buffer {
  const zip = new AdmZip();
  zip.addFile("CLAUDE.md", Buffer.from("# My Team\n\nDescription"));
  zip.addFile("src/index.ts", Buffer.from("console.log('hello');"));
  return zip.toBuffer();
}

/**
 * Helper to create a ZIP with a single top-level directory containing CLAUDE.md.
 */
function createNestedZip(dirName: string): Buffer {
  const zip = new AdmZip();
  zip.addFile(`${dirName}/CLAUDE.md`, Buffer.from("# Nested Team\n\nDesc"));
  zip.addFile(`${dirName}/src/index.ts`, Buffer.from("console.log('hi');"));
  return zip.toBuffer();
}

describe("validateZip", () => {
  it("returns valid for ZIP with CLAUDE.md at root", () => {
    const buffer = createValidZip();
    const result: ZipValidationResult = validateZip(buffer);

    expect(result.valid).toBe(true);
    expect(result.rootPrefix).toBe("");
  });

  it("returns valid with rootPrefix for single top-level directory containing CLAUDE.md", () => {
    const buffer = createNestedZip("my-team");
    const result = validateZip(buffer);

    expect(result.valid).toBe(true);
    expect(result.rootPrefix).toBe("my-team/");
  });

  it("rejects ZIP with path traversal entry", () => {
    const zip = new AdmZip();
    zip.addFile("CLAUDE.md", Buffer.from("# Team"));
    zip.addFile("placeholder.txt", Buffer.from("malicious"));

    // AdmZip sanitizes paths on addFile, so manipulate after creation
    const entries = zip.getEntries();
    const target = entries.find((e) => e.entryName === "placeholder.txt");
    if (target) {
      target.entryName = "../../etc/passwd";
    }

    const buffer = zip.toBuffer();

    const result = validateZip(buffer);

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("Path traversal");
  });

  it("rejects ZIP with symlink entry", () => {
    // Create a ZIP and manually set symlink attribute on an entry
    const zip = new AdmZip();
    zip.addFile("CLAUDE.md", Buffer.from("# Team"));
    zip.addFile("link-to-secret", Buffer.from(""));

    // Set the symlink bit on the second entry
    const entries = zip.getEntries();
    const linkEntry = entries.find((e) => e.entryName === "link-to-secret");
    if (linkEntry) {
      // Unix symlink: attr high 16 bits = 0o120000 (symlink file type)
      linkEntry.header.attr = (0o120777 << 16) >>> 0;
    }

    const buffer = zip.toBuffer();
    const result = validateZip(buffer);

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("Symbolic links");
  });

  it("rejects ZIP without CLAUDE.md anywhere", () => {
    const zip = new AdmZip();
    zip.addFile("README.md", Buffer.from("# Not CLAUDE.md"));
    zip.addFile("src/index.ts", Buffer.from("code"));
    const buffer = zip.toBuffer();

    const result = validateZip(buffer);

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("CLAUDE.md not found");
  });

  it("rejects ZIP with uncompressed size exceeding limit", () => {
    const zip = new AdmZip();
    zip.addFile("CLAUDE.md", Buffer.from("# Team"));
    // Add a large file (simulate via options)
    zip.addFile("large.bin", Buffer.from("x".repeat(1024)));
    const buffer = zip.toBuffer();

    // Set a very low limit to trigger the check
    const result = validateZip(buffer, { maxUncompressedMb: 0.0001 });

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("Uncompressed size");
  });

  it("rejects ZIP with entry count exceeding limit", () => {
    const zip = new AdmZip();
    zip.addFile("CLAUDE.md", Buffer.from("# Team"));
    for (let i = 0; i < 10; i++) {
      zip.addFile(`file-${i}.txt`, Buffer.from(`content-${i}`));
    }
    const buffer = zip.toBuffer();

    // Set a very low entry limit
    const result = validateZip(buffer, { maxEntries: 5 });

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("Too many entries");
  });

  it("rejects empty ZIP (no entries)", () => {
    const zip = new AdmZip();
    const buffer = zip.toBuffer();

    const result = validateZip(buffer);

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("empty");
  });

  it("handles ZIP with multiple top-level directories (no single root)", () => {
    const zip = new AdmZip();
    zip.addFile("dir-a/file.txt", Buffer.from("a"));
    zip.addFile("dir-b/file.txt", Buffer.from("b"));
    const buffer = zip.toBuffer();

    const result = validateZip(buffer);

    expect(result.valid).toBe(false);
    expect(result.error).toBe("INVALID_ZIP");
    expect(result.message).toContain("CLAUDE.md not found");
  });
});
