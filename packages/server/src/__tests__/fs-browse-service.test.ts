import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import os from "os";

// Mock logger to prevent config import issues
vi.mock("../logger.js", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { FsBrowseService } from "../services/fs-browse-service.js";
import { ServiceError } from "../utils/service-error.js";

let tmpDir: string;

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fs-browse-test-"));
});

afterEach(async () => {
  await fsp.rm(tmpDir, { recursive: true, force: true });
});

describe("FsBrowseService.listDirectories", () => {
  it("returns only directories from a directory with mixed files and subdirs", async () => {
    // Create mixed contents
    await fsp.mkdir(path.join(tmpDir, "subdir-a"));
    await fsp.mkdir(path.join(tmpDir, "subdir-b"));
    await fsp.writeFile(path.join(tmpDir, "file.txt"), "content");
    await fsp.writeFile(path.join(tmpDir, "readme.md"), "# Hello");

    const result = await FsBrowseService.listDirectories(tmpDir);

    expect(result.currentPath).toBe(tmpDir);
    expect(result.entries).toHaveLength(2);
    expect(result.entries.map((e) => e.name).sort()).toEqual(["subdir-a", "subdir-b"]);
    // Ensure files are not included
    expect(result.entries.find((e) => e.name === "file.txt")).toBeUndefined();
    expect(result.entries.find((e) => e.name === "readme.md")).toBeUndefined();
  });

  it("defaults to home directory when no argument is provided", async () => {
    const result = await FsBrowseService.listDirectories();

    expect(result.currentPath).toBe(os.homedir());
    expect(Array.isArray(result.entries)).toBe(true);
  });

  it("defaults to home directory when empty string is provided", async () => {
    const result = await FsBrowseService.listDirectories("");

    expect(result.currentPath).toBe(os.homedir());
  });

  it("returns empty entries for an empty directory", async () => {
    const emptyDir = path.join(tmpDir, "empty");
    await fsp.mkdir(emptyDir);

    const result = await FsBrowseService.listDirectories(emptyDir);

    expect(result.currentPath).toBe(emptyDir);
    expect(result.entries).toEqual([]);
  });

  it("throws INVALID_PATH for nonexistent path", async () => {
    const nonexistent = path.join(tmpDir, "does-not-exist");

    await expect(FsBrowseService.listDirectories(nonexistent)).rejects.toThrowError(
      expect.objectContaining({
        code: "INVALID_PATH",
        status: 400,
      }),
    );
  });

  it("throws NOT_A_DIRECTORY for a file path", async () => {
    const filePath = path.join(tmpDir, "a-file.txt");
    await fsp.writeFile(filePath, "content");

    await expect(FsBrowseService.listDirectories(filePath)).rejects.toThrowError(
      expect.objectContaining({
        code: "NOT_A_DIRECTORY",
        status: 400,
      }),
    );
  });

  it("throws INVALID_PATH when path contains .. traversal segments", async () => {
    const traversalPath = path.join(tmpDir, "..", "etc");

    await expect(FsBrowseService.listDirectories(traversalPath)).rejects.toThrowError(
      expect.objectContaining({
        code: "INVALID_PATH",
        status: 400,
      }),
    );
  });

  it("throws INVALID_PATH for bare .. path", async () => {
    await expect(FsBrowseService.listDirectories("..")).rejects.toThrowError(
      expect.objectContaining({
        code: "INVALID_PATH",
      }),
    );
  });

  it("sorts visible directories before hidden, each group case-insensitive", async () => {
    await fsp.mkdir(path.join(tmpDir, "Zebra"));
    await fsp.mkdir(path.join(tmpDir, "alpha"));
    await fsp.mkdir(path.join(tmpDir, "Beta"));
    await fsp.mkdir(path.join(tmpDir, ".hidden-b"));
    await fsp.mkdir(path.join(tmpDir, ".hidden-a"));

    const result = await FsBrowseService.listDirectories(tmpDir);

    const names = result.entries.map((e) => e.name);
    // Visible first (case-insensitive alphabetical): alpha, Beta, Zebra
    // Then hidden (case-insensitive alphabetical): .hidden-a, .hidden-b
    expect(names).toEqual(["alpha", "Beta", "Zebra", ".hidden-a", ".hidden-b"]);
  });

  it("hasChildren is true for directory containing subdirectories, false for empty", async () => {
    const parentDir = path.join(tmpDir, "parent");
    const childDir = path.join(parentDir, "child");
    const emptyDir = path.join(tmpDir, "empty-dir");
    await fsp.mkdir(childDir, { recursive: true });
    await fsp.mkdir(emptyDir);

    const result = await FsBrowseService.listDirectories(tmpDir);

    const parentEntry = result.entries.find((e) => e.name === "parent");
    const emptyEntry = result.entries.find((e) => e.name === "empty-dir");

    expect(parentEntry).toBeDefined();
    expect(parentEntry!.hasChildren).toBe(true);

    expect(emptyEntry).toBeDefined();
    expect(emptyEntry!.hasChildren).toBe(false);
  });

  it("hasChildren is false for directory containing only files", async () => {
    const dirWithFiles = path.join(tmpDir, "files-only");
    await fsp.mkdir(dirWithFiles);
    await fsp.writeFile(path.join(dirWithFiles, "a.txt"), "a");
    await fsp.writeFile(path.join(dirWithFiles, "b.txt"), "b");

    const result = await FsBrowseService.listDirectories(tmpDir);

    const entry = result.entries.find((e) => e.name === "files-only");
    expect(entry).toBeDefined();
    expect(entry!.hasChildren).toBe(false);
  });

  // Permission-denied test: only run on non-Windows platforms
  if (process.platform !== "win32") {
    it("throws PERMISSION_DENIED when target path cannot be read", async () => {
      const restrictedDir = path.join(tmpDir, "restricted");
      await fsp.mkdir(restrictedDir);
      await fsp.chmod(restrictedDir, 0o000);

      try {
        await expect(FsBrowseService.listDirectories(restrictedDir)).rejects.toThrowError(
          expect.objectContaining({
            code: "PERMISSION_DENIED",
            status: 403,
          }),
        );
      } finally {
        // Restore permissions for cleanup
        await fsp.chmod(restrictedDir, 0o755);
      }
    });
  }

  it("returns entries with correct path property (absolute paths)", async () => {
    await fsp.mkdir(path.join(tmpDir, "mydir"));

    const result = await FsBrowseService.listDirectories(tmpDir);

    const entry = result.entries.find((e) => e.name === "mydir");
    expect(entry).toBeDefined();
    expect(entry!.path).toBe(path.join(tmpDir, "mydir"));
    expect(path.isAbsolute(entry!.path)).toBe(true);
  });
});
