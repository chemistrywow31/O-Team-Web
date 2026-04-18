import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { readLog, truncateNodeLogs } from "../services/log-service.js";

describe("LogService", () => {
  let tmpDir: string;

  beforeEach(() => {
    vi.clearAllMocks();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "log-service-test-"));
  });

  afterEach(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  describe("readLog", () => {
    it("reads full file content", async () => {
      const logPath = path.join(tmpDir, "test.log");
      fs.writeFileSync(logPath, "Hello World\nLine 2\n");

      const result = await readLog(logPath);

      expect(result.content).toBe("Hello World\nLine 2\n");
      expect(result.totalBytes).toBe(19);
      expect(result.offset).toBe(0);
    });

    it("reads partial content with offset and limit", async () => {
      const logPath = path.join(tmpDir, "test.log");
      fs.writeFileSync(logPath, "0123456789ABCDEF");

      const result = await readLog(logPath, 5, 5);

      expect(result.content).toBe("56789");
      expect(result.totalBytes).toBe(16);
      expect(result.offset).toBe(5);
    });

    it("returns empty for non-existent file", async () => {
      const logPath = path.join(tmpDir, "nonexistent.log");

      const result = await readLog(logPath);

      expect(result.content).toBe("");
      expect(result.totalBytes).toBe(0);
      expect(result.offset).toBe(0);
    });

    it("returns empty when offset exceeds file size", async () => {
      const logPath = path.join(tmpDir, "test.log");
      fs.writeFileSync(logPath, "short");

      const result = await readLog(logPath, 100);

      expect(result.content).toBe("");
      expect(result.totalBytes).toBe(5);
      expect(result.offset).toBe(100);
    });

    it("reads remaining bytes when limit exceeds available", async () => {
      const logPath = path.join(tmpDir, "test.log");
      fs.writeFileSync(logPath, "Hello");

      const result = await readLog(logPath, 0, 100);

      expect(result.content).toBe("Hello");
      expect(result.totalBytes).toBe(5);
    });

    it("handles empty file", async () => {
      const logPath = path.join(tmpDir, "empty.log");
      fs.writeFileSync(logPath, "");

      const result = await readLog(logPath);

      expect(result.content).toBe("");
      expect(result.totalBytes).toBe(0);
      expect(result.offset).toBe(0);
    });
  });

  describe("truncateNodeLogs", () => {
    it("truncates both raw and clean log files to 0 bytes", async () => {
      const rawPath = path.join(tmpDir, "test.raw.log");
      const cleanPath = path.join(tmpDir, "test.clean.log");

      fs.writeFileSync(rawPath, "raw content here\n");
      fs.writeFileSync(cleanPath, "clean content here\n");

      await truncateNodeLogs(rawPath, cleanPath);

      expect(fs.readFileSync(rawPath, "utf-8")).toBe("");
      expect(fs.readFileSync(cleanPath, "utf-8")).toBe("");
      expect(fs.statSync(rawPath).size).toBe(0);
      expect(fs.statSync(cleanPath).size).toBe(0);
    });

    it("does not throw if files do not exist", async () => {
      const rawPath = path.join(tmpDir, "missing.raw.log");
      const cleanPath = path.join(tmpDir, "missing.clean.log");

      await expect(truncateNodeLogs(rawPath, cleanPath)).resolves.not.toThrow();
    });

    it("truncates one file even if the other does not exist", async () => {
      const rawPath = path.join(tmpDir, "existing.raw.log");
      const cleanPath = path.join(tmpDir, "missing.clean.log");

      fs.writeFileSync(rawPath, "content");

      await truncateNodeLogs(rawPath, cleanPath);

      expect(fs.readFileSync(rawPath, "utf-8")).toBe("");
    });
  });
});
