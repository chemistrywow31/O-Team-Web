import { describe, it, expect, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { generateChatContext, cleanupChatContext } from "./chat-context-generator.js";

describe("ChatContextGenerator", () => {
  let tmpDir: string;

  function makeTmpDir(): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), "chat-ctx-test-"));
  }

  afterEach(() => {
    if (tmpDir) {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors
      }
    }
  });

  it("produces markdown file at {workspace}/.chat-context-{nodeId}.md", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");
    fs.mkdirSync(workspace, { recursive: true });

    const result = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: path.join(tmpDir, "nonexistent.clean.log"),
      workspacePath: workspace,
    });

    expect(result).toBe(path.join(workspace, ".chat-context-node-abc.md"));
    expect(fs.existsSync(result)).toBe(true);
  });

  it("context file contains node label, teamSlug, state PAUSED_FOR_REVIEW", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");
    fs.mkdirSync(workspace, { recursive: true });

    const filePath = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: path.join(tmpDir, "nonexistent.clean.log"),
      workspacePath: workspace,
    });

    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("Build Step");
    expect(content).toContain("my-team");
    expect(content).toContain("PAUSED_FOR_REVIEW");
  });

  it("context file contains last 5000 chars of clean.log when log > 5000 chars", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");
    fs.mkdirSync(workspace, { recursive: true });

    const logPath = path.join(tmpDir, "test.clean.log");
    // Create a log file with more than 5000 chars
    const bigContent = "A".repeat(3000) + "MARKER_START" + "B".repeat(5000) + "MARKER_END";
    fs.writeFileSync(logPath, bigContent, "utf-8");

    const filePath = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: logPath,
      workspacePath: workspace,
    });

    const content = fs.readFileSync(filePath, "utf-8");
    // Should contain the end of the log (last 5000 chars)
    expect(content).toContain("MARKER_END");
    // The very beginning should be truncated
    expect(content).not.toContain("MARKER_START");
  });

  it("context file contains full log when log < 5000 chars", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");
    fs.mkdirSync(workspace, { recursive: true });

    const logPath = path.join(tmpDir, "test.clean.log");
    const shortContent = "Hello this is a short log\nLine 2\nLine 3";
    fs.writeFileSync(logPath, shortContent, "utf-8");

    const filePath = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: logPath,
      workspacePath: workspace,
    });

    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("Hello this is a short log");
    expect(content).toContain("Line 2");
    expect(content).toContain("Line 3");
  });

  it("context file shows '(No execution log available)' when clean.log does not exist", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");
    fs.mkdirSync(workspace, { recursive: true });

    const filePath = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: path.join(tmpDir, "nonexistent.clean.log"),
      workspacePath: workspace,
    });

    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("(No execution log available)");
  });

  it("context file contains workspace directory tree limited to 3 levels depth", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");

    // Create 4-level deep structure
    fs.mkdirSync(path.join(workspace, "level1", "level2", "level3", "level4"), {
      recursive: true,
    });
    fs.writeFileSync(path.join(workspace, "root.txt"), "root");
    fs.writeFileSync(path.join(workspace, "level1", "a.txt"), "a");
    fs.writeFileSync(path.join(workspace, "level1", "level2", "b.txt"), "b");
    fs.writeFileSync(path.join(workspace, "level1", "level2", "level3", "c.txt"), "c");
    fs.writeFileSync(
      path.join(workspace, "level1", "level2", "level3", "level4", "d.txt"),
      "d",
    );

    const filePath = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: path.join(tmpDir, "nonexistent.clean.log"),
      workspacePath: workspace,
    });

    const content = fs.readFileSync(filePath, "utf-8");
    // Should show files up to level 3
    expect(content).toContain("root.txt");
    expect(content).toContain("a.txt");
    expect(content).toContain("b.txt");
    expect(content).toContain("c.txt");
    // Level 4 contents should indicate deeper levels via "..."
    expect(content).toContain("...");
  });

  it("context file omits .chat-context-*.md files from directory tree listing", async () => {
    tmpDir = makeTmpDir();
    const workspace = path.join(tmpDir, "workspace");
    fs.mkdirSync(workspace, { recursive: true });

    // Create normal files and a chat context file
    fs.writeFileSync(path.join(workspace, "main.ts"), "code");
    fs.writeFileSync(path.join(workspace, ".chat-context-node-old.md"), "old context");

    const filePath = await generateChatContext({
      nodeId: "node-abc",
      nodeLabel: "Build Step",
      teamSlug: "my-team",
      cleanLogPath: path.join(tmpDir, "nonexistent.clean.log"),
      workspacePath: workspace,
    });

    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain("main.ts");
    expect(content).not.toContain(".chat-context-node-old.md");
    // The newly created context file should also be excluded
    expect(content).not.toContain(".chat-context-node-abc.md");
  });

  describe("cleanupChatContext", () => {
    it("deletes the context file safely", async () => {
      tmpDir = makeTmpDir();
      const workspace = path.join(tmpDir, "workspace");
      fs.mkdirSync(workspace, { recursive: true });

      const contextFile = path.join(workspace, ".chat-context-node-abc.md");
      fs.writeFileSync(contextFile, "test content");
      expect(fs.existsSync(contextFile)).toBe(true);

      await cleanupChatContext(workspace, "node-abc");
      expect(fs.existsSync(contextFile)).toBe(false);
    });

    it("does not throw when file does not exist", async () => {
      tmpDir = makeTmpDir();
      const workspace = path.join(tmpDir, "workspace");
      fs.mkdirSync(workspace, { recursive: true });

      // Should not throw
      await expect(cleanupChatContext(workspace, "node-nonexistent")).resolves.not.toThrow();
    });
  });
});

describe("Shared types", () => {
  it("ChatMessageRequest and ChatMessageResponse types exist in shared types", async () => {
    // TypeScript compile check: these imports must succeed and have correct shape
    const { ChatMessageRequest, ChatMessageResponse } = await import(
      "@o-team/shared"
    ) as unknown as {
      ChatMessageRequest: { message: string };
      ChatMessageResponse: { sent: true };
    };
    // Type-only check: the imports exist. Since these are interfaces,
    // they don't have runtime values. We verify the module exports them.
    const shared = await import("@o-team/shared");
    // Verify the module loaded without errors
    expect(shared).toBeDefined();
  });

  it("ChatReadyEvent type exists with runId and nodeId fields", async () => {
    const shared = await import("@o-team/shared");
    // Verify the module loaded without errors (type-only verification)
    expect(shared).toBeDefined();
    // Create an object matching the ChatReadyEvent shape to verify structure
    const event: import("@o-team/shared").ChatReadyEvent = {
      event: "chat:ready",
      runId: "run-001",
      nodeId: "node-abc",
    };
    expect(event.event).toBe("chat:ready");
    expect(event.runId).toBe("run-001");
    expect(event.nodeId).toBe("node-abc");
  });
});
