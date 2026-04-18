import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, rm, unlink } from "fs/promises";
import path from "path";
import os from "os";

// Mock Socket.IO
const mockEmit = vi.fn();
const mockTo = vi.fn().mockReturnValue({ emit: mockEmit });
const mockIO = { to: mockTo };

vi.mock("../socket/index.js", () => ({
  getIO: () => mockIO,
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { WorkspaceWatcher } from "../services/workspace-watcher.js";

describe("WorkspaceWatcher", () => {
  let watcher: WorkspaceWatcher;
  let tmpDir: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    watcher = new WorkspaceWatcher();
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "ws-watcher-test-"));
  });

  afterEach(async () => {
    watcher.stopAll();
    await rm(tmpDir, { recursive: true, force: true });
  });

  describe("startWatching", () => {
    it("should emit workspace:change when a file is created", async () => {
      const runId = "run-001";
      watcher.startWatching(runId, tmpDir);

      // Write a file to trigger the watcher
      await writeFile(path.join(tmpDir, "output.txt"), "hello");

      // Wait for debounce (200ms) + filesystem event delay
      await new Promise((resolve) => setTimeout(resolve, 500));

      expect(mockTo).toHaveBeenCalledWith(`run:${runId}`);
      expect(mockEmit).toHaveBeenCalledWith(
        "workspace:change",
        expect.objectContaining({
          event: "workspace:change",
          runId,
          path: expect.stringContaining("output.txt"),
        }),
      );
    });

    it("should emit event with relative path, not absolute", async () => {
      const runId = "run-002";
      watcher.startWatching(runId, tmpDir);

      await writeFile(path.join(tmpDir, "result.md"), "# Result");

      await new Promise((resolve) => setTimeout(resolve, 500));

      expect(mockEmit).toHaveBeenCalledWith(
        "workspace:change",
        expect.objectContaining({
          path: "result.md",
        }),
      );
      // Verify path is NOT absolute
      const calls = mockEmit.mock.calls.filter(
        (c: unknown[]) => c[0] === "workspace:change",
      );
      for (const call of calls) {
        const evt = call[1] as { path: string };
        expect(evt.path.startsWith("/")).toBe(false);
      }
    });
  });

  describe("debounce", () => {
    it("should debounce rapid writes to the same file into a single event", async () => {
      const runId = "run-003";
      watcher.startWatching(runId, tmpDir);

      const filePath = path.join(tmpDir, "rapid.txt");
      // Write the same file 3 times in quick succession
      await writeFile(filePath, "v1");
      await new Promise((resolve) => setTimeout(resolve, 30));
      await writeFile(filePath, "v2");
      await new Promise((resolve) => setTimeout(resolve, 30));
      await writeFile(filePath, "v3");

      // Wait for debounce to settle
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Count workspace:change events for rapid.txt
      const rapidEvents = mockEmit.mock.calls.filter(
        (c: unknown[]) =>
          c[0] === "workspace:change" &&
          (c[1] as { path: string }).path.includes("rapid.txt"),
      );
      // Should be only 1 due to debounce (3 writes within debounce window)
      expect(rapidEvents.length).toBe(1);
    });
  });

  describe("stopWatching", () => {
    it("should stop emitting events after stopWatching is called", async () => {
      const runId = "run-004";
      watcher.startWatching(runId, tmpDir);

      // Write a file to verify watcher is active
      await writeFile(path.join(tmpDir, "before-stop.txt"), "data");
      await new Promise((resolve) => setTimeout(resolve, 500));

      const beforeCount = mockEmit.mock.calls.filter(
        (c: unknown[]) => c[0] === "workspace:change",
      ).length;
      expect(beforeCount).toBeGreaterThan(0);

      // Stop and clear
      watcher.stopWatching(runId);
      mockEmit.mockClear();

      // Write another file - should not emit
      await writeFile(path.join(tmpDir, "after-stop.txt"), "data");
      await new Promise((resolve) => setTimeout(resolve, 500));

      const afterCount = mockEmit.mock.calls.filter(
        (c: unknown[]) => c[0] === "workspace:change",
      ).length;
      expect(afterCount).toBe(0);
    });

    it("should be a no-op for unknown runId", () => {
      // Should not throw
      expect(() => watcher.stopWatching("unknown-run")).not.toThrow();
    });
  });

  describe("stopAll", () => {
    it("should stop all active watchers", async () => {
      const tmpDir2 = await mkdtemp(path.join(os.tmpdir(), "ws-watcher-test2-"));

      try {
        watcher.startWatching("run-A", tmpDir);
        watcher.startWatching("run-B", tmpDir2);

        watcher.stopAll();
        mockEmit.mockClear();

        // Write to both directories
        await writeFile(path.join(tmpDir, "file-a.txt"), "a");
        await writeFile(path.join(tmpDir2, "file-b.txt"), "b");

        await new Promise((resolve) => setTimeout(resolve, 500));

        const afterCount = mockEmit.mock.calls.filter(
          (c: unknown[]) => c[0] === "workspace:change",
        ).length;
        expect(afterCount).toBe(0);
      } finally {
        await rm(tmpDir2, { recursive: true, force: true });
      }
    });
  });

  describe("idempotency", () => {
    it("should not create duplicate watchers for the same runId", async () => {
      const runId = "run-idem";
      watcher.startWatching(runId, tmpDir);
      watcher.startWatching(runId, tmpDir); // Second call is a no-op

      await writeFile(path.join(tmpDir, "idempotent.txt"), "data");
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Should have at most 1 event (not duplicated)
      const events = mockEmit.mock.calls.filter(
        (c: unknown[]) =>
          c[0] === "workspace:change" &&
          (c[1] as { path: string }).path.includes("idempotent.txt"),
      );
      expect(events.length).toBe(1);
    });
  });

  describe("changeType detection", () => {
    it("should emit 'unlink' changeType when a file is deleted", async () => {
      const runId = "run-del";
      const filePath = path.join(tmpDir, "to-delete.txt");

      // Create file first
      await writeFile(filePath, "will be deleted");
      await new Promise((resolve) => setTimeout(resolve, 100));

      watcher.startWatching(runId, tmpDir);
      mockEmit.mockClear();

      // Delete the file
      await unlink(filePath);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Should get an event with changeType "unlink"
      const deleteEvents = mockEmit.mock.calls.filter(
        (c: unknown[]) =>
          c[0] === "workspace:change" &&
          (c[1] as { changeType: string }).changeType === "unlink",
      );
      expect(deleteEvents.length).toBeGreaterThanOrEqual(1);
    });

    it("should emit 'change' changeType when a file is modified", async () => {
      const runId = "run-mod";
      const filePath = path.join(tmpDir, "modify-me.txt");

      // Create file first
      await writeFile(filePath, "initial content");
      await new Promise((resolve) => setTimeout(resolve, 100));

      watcher.startWatching(runId, tmpDir);
      mockEmit.mockClear();

      // Modify the file
      await writeFile(filePath, "updated content");
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Should emit event with changeType "add" or "change" (file exists)
      const changeEvents = mockEmit.mock.calls.filter(
        (c: unknown[]) =>
          c[0] === "workspace:change" &&
          ["add", "change"].includes((c[1] as { changeType: string }).changeType),
      );
      expect(changeEvents.length).toBeGreaterThanOrEqual(1);
    });
  });
});
