import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("fs/promises", () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
  copyFile: vi.fn().mockResolvedValue(undefined),
  stat: vi.fn().mockResolvedValue({ isFile: () => true }),
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { mkdir, copyFile, stat } from "fs/promises";
import { setupContext, relayOutput } from "../runner/context-relay.js";

describe("context-relay", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("setupContext", () => {
    it("creates run-scoped directory using runId", async () => {
      await setupContext("/teams/alpha", "run-001");

      expect(mkdir).toHaveBeenCalledWith("/teams/alpha/run-001", { recursive: true });
    });
  });

  describe("relayOutput", () => {
    it("copies output.md from run-scoped dir to next node's run-scoped input.md", async () => {
      const result = await relayOutput("/teams/alpha", "/teams/beta", "run-001");

      expect(stat).toHaveBeenCalledWith("/teams/alpha/run-001/output.md");
      expect(mkdir).toHaveBeenCalledWith("/teams/beta/run-001", { recursive: true });
      expect(copyFile).toHaveBeenCalledWith(
        "/teams/alpha/run-001/output.md",
        "/teams/beta/run-001/input.md"
      );
      expect(result).toBe(true);
    });

    it("returns false and does not copy when output.md does not exist", async () => {
      (stat as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("ENOENT"));

      const result = await relayOutput("/teams/alpha", "/teams/beta", "run-001");

      expect(stat).toHaveBeenCalledWith("/teams/alpha/run-001/output.md");
      expect(copyFile).not.toHaveBeenCalled();
      expect(result).toBe(false);
    });

    it("different runIds use different directories (no race condition)", async () => {
      await relayOutput("/teams/alpha", "/teams/beta", "run-001");
      await relayOutput("/teams/alpha", "/teams/beta", "run-002");

      expect(stat).toHaveBeenCalledWith("/teams/alpha/run-001/output.md");
      expect(stat).toHaveBeenCalledWith("/teams/alpha/run-002/output.md");
      expect(copyFile).toHaveBeenCalledWith(
        "/teams/alpha/run-001/output.md",
        "/teams/beta/run-001/input.md"
      );
      expect(copyFile).toHaveBeenCalledWith(
        "/teams/alpha/run-002/output.md",
        "/teams/beta/run-002/input.md"
      );
    });
  });
});
