import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import path from "path";
import os from "os";
import fs from "fs";

// Mock Socket.IO
const mockEmit = vi.fn();
const mockTo = vi.fn(() => ({ emit: mockEmit }));

vi.mock("../socket/index.js", () => ({
  getIO: vi.fn(() => ({
    to: mockTo,
  })),
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

// Mock node-pty to avoid posix_spawnp issues in sandboxed environments
const mockOnData = vi.fn();
const mockOnExit = vi.fn();
const mockKill = vi.fn();

vi.mock("node-pty", () => ({
  default: {
    spawn: vi.fn(),
  },
  spawn: vi.fn(),
}));

// Mock tree-kill
const mockTreeKill = vi.fn(
  (_pid: number, _signal: string, cb?: (err?: Error) => void) => {
    if (cb) cb();
  },
);
vi.mock("tree-kill", () => ({
  default: mockTreeKill,
}));

// Mock strip-ansi
vi.mock("strip-ansi", () => ({
  // eslint-disable-next-line no-control-regex
  default: (str: string) => str.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, ""),
}));

import { emitRunState, emitNodeState, emitPtyOutput } from "../socket/run-events.js";
import { getIO } from "../socket/index.js";

describe("Socket.IO run-events helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("emitRunState emits run:state event to run:{runId} room", () => {
    emitRunState("run-001", "RUNNING", { startedAt: new Date("2026-01-01") });

    const io = getIO();
    expect(io.to).toHaveBeenCalledWith("run:run-001");
    expect(mockEmit).toHaveBeenCalledWith(
      "run:state",
      expect.objectContaining({
        event: "run:state",
        runId: "run-001",
        state: "RUNNING",
      }),
    );
  });

  it("emitNodeState emits run:node:state event to run:{runId} room", () => {
    emitNodeState("run-001", "node-abc", "RUNNING", {
      startedAt: new Date("2026-01-01"),
    });

    const io = getIO();
    expect(io.to).toHaveBeenCalledWith("run:run-001");
    expect(mockEmit).toHaveBeenCalledWith(
      "run:node:state",
      expect.objectContaining({
        event: "run:node:state",
        runId: "run-001",
        nodeId: "node-abc",
        state: "RUNNING",
      }),
    );
  });

  it("emitPtyOutput emits pty:output event to run:{runId}:node:{nodeId} room", () => {
    emitPtyOutput("run-001", "node-abc", "hello world\n");

    const io = getIO();
    expect(io.to).toHaveBeenCalledWith("run:run-001:node:node-abc");
    expect(mockEmit).toHaveBeenCalledWith(
      "pty:output",
      expect.objectContaining({
        event: "pty:output",
        nodeId: "node-abc",
        source: "pty",
        data: "hello world\n",
      }),
    );
  });
});

describe("PTYManager", () => {
  let tmpDir: string;
  let onDataCallback: ((data: string) => void) | null;
  let onExitCallback: ((result: { exitCode: number }) => void) | null;
  let mockPty: {
    onData: ReturnType<typeof vi.fn>;
    onExit: ReturnType<typeof vi.fn>;
    kill: ReturnType<typeof vi.fn>;
    pid: number;
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    onDataCallback = null;
    onExitCallback = null;

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pty-test-"));

    mockPty = {
      onData: vi.fn((cb: (data: string) => void) => {
        onDataCallback = cb;
      }),
      onExit: vi.fn((cb: (result: { exitCode: number }) => void) => {
        onExitCallback = cb;
      }),
      kill: vi.fn(),
      pid: 12345,
    };

    // Setup mock for node-pty spawn
    const nodePty = await import("node-pty");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spawnMock = vi.mocked((nodePty as any).spawn || (nodePty as any).default.spawn);
    spawnMock.mockReturnValue(mockPty as unknown as ReturnType<typeof nodePty.spawn>);
  });

  afterEach(async () => {
    // Trigger exit on any PTY sessions that were not cleaned up
    if (onExitCallback) {
      try {
        onExitCallback({ exitCode: -1 });
      } catch {
        // Ignore errors during cleanup
      }
    }

    // Allow streams to close before removing tmpDir
    await new Promise((r) => setTimeout(r, 50));

    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  it("spawn creates a node-pty process with correct options (xterm-256color, cols 220, rows 50)", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();
    const nodePty = await import("node-pty");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spawnFn = vi.mocked((nodePty as any).spawn || (nodePty as any).default.spawn);

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: 'echo "hello pty"',
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    expect(spawnFn).toHaveBeenCalledWith(
      expect.any(String), // shell path
      ["-c", 'echo "hello pty"'],
      expect.objectContaining({
        name: "xterm-256color",
        cols: 220,
        rows: 50,
      }),
    );

    // Clean up session
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("spawn sets cwd to workspaceRoot + workingDir", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();
    const nodePty = await import("node-pty");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spawnFn = vi.mocked((nodePty as any).spawn || (nodePty as any).default.spawn);

    const subDir = path.join(tmpDir, "subdir");
    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "pwd",
      workingDir: "subdir",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    expect(spawnFn).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Array),
      expect.objectContaining({
        cwd: subDir,
      }),
    );

    // Verify subdir was created
    expect(fs.existsSync(subDir)).toBe(true);

    // Clean up session
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("spawn merges env: process.env + envOverrides + ANTHROPIC_API_KEY + FORCE_COLOR=1", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();
    const nodePty = await import("node-pty");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spawnFn = vi.mocked((nodePty as any).spawn || (nodePty as any).default.spawn);

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "echo test",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: { MY_TEST_VAR: "hello123" },
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    const spawnCall = spawnFn.mock.calls[0];
    const envArg = spawnCall[2]?.env as Record<string, string>;

    expect(envArg.MY_TEST_VAR).toBe("hello123");
    expect(envArg.FORCE_COLOR).toBe("1");
    // ANTHROPIC_API_KEY should be present (empty string if not set)
    expect("ANTHROPIC_API_KEY" in envArg).toBe(true);

    // Clean up session
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("batch flushes accumulated stdout every 80ms via onOutput callback", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    const onOutput = vi.fn();
    const onExit = vi.fn();

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "echo test",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput,
      onExit,
    });

    // Simulate PTY data arriving
    expect(onDataCallback).not.toBeNull();
    onDataCallback!("line1\r\n");
    onDataCallback!("line2\r\n");
    onDataCallback!("line3\r\n");

    // Before 80ms, onOutput should not have been called
    expect(onOutput).not.toHaveBeenCalled();

    // Advance time by 80ms
    vi.advanceTimersByTime(80);

    // Now onOutput should have been called once with accumulated data
    expect(onOutput).toHaveBeenCalledTimes(1);
    expect(onOutput).toHaveBeenCalledWith("line1\r\nline2\r\nline3\r\n");

    // Clean up
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("does not flush empty buffers (no empty data callbacks)", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    const onOutput = vi.fn();
    const onExit = vi.fn();

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "echo test",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput,
      onExit,
    });

    // Advance several 80ms intervals without any PTY data
    vi.advanceTimersByTime(400);

    // onOutput should never be called with empty buffer
    expect(onOutput).not.toHaveBeenCalled();

    // Clean up
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("writes raw output to .raw.log (preserving ANSI codes)", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    const onOutput = vi.fn();
    const onExit = vi.fn();

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "echo test",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput,
      onExit,
    });

    // Simulate PTY data with ANSI codes
    expect(onDataCallback).not.toBeNull();
    const ansiData = "\x1b[32mGREEN\x1b[0m\r\n";
    onDataCallback!(ansiData);

    // Wait for stream to flush
    await new Promise((r) => setTimeout(r, 50));

    const rawContent = fs.readFileSync(rawLogPath, "utf-8");
    // Raw log should contain ANSI escape sequences
    expect(rawContent).toContain("\x1b[32m");
    expect(rawContent).toContain("GREEN");

    // Clean up
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("writes stripped output to .clean.log (no ANSI codes)", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    const onOutput = vi.fn();
    const onExit = vi.fn();

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "echo test",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput,
      onExit,
    });

    // Simulate PTY data with ANSI codes
    expect(onDataCallback).not.toBeNull();
    const ansiData = "\x1b[32mGREEN\x1b[0m\r\n";
    onDataCallback!(ansiData);

    // Wait for strip-ansi async write to complete
    await new Promise((r) => setTimeout(r, 100));

    const cleanContent = fs.readFileSync(cleanLogPath, "utf-8");
    // Clean log should have text without ANSI escape sequences
    expect(cleanContent).toContain("GREEN");
    // eslint-disable-next-line no-control-regex
    expect(cleanContent).not.toMatch(/\x1b\[/);

    // Clean up
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("on exit flushes remaining buffer, closes log streams, clears timer, calls onExit with exit code", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    const onOutput = vi.fn();
    const onExit = vi.fn();

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "echo test",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput,
      onExit,
    });

    // Simulate some buffered data
    expect(onDataCallback).not.toBeNull();
    onDataCallback!("remaining data");

    // Trigger exit before the 80ms flush
    expect(onExitCallback).not.toBeNull();
    onExitCallback!({ exitCode: 0 });
    onExitCallback = null;

    // onExit should be called with exit code
    expect(onExit).toHaveBeenCalledWith(0);

    // Remaining buffer should have been flushed to onOutput
    expect(onOutput).toHaveBeenCalledWith("remaining data");

    // Session should be removed
    expect(manager.getSession("run-001", "node-1")).toBeUndefined();

    vi.useRealTimers();
  });

  it("kill uses tree-kill with PID and SIGTERM by default", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    // Session should exist
    expect(manager.getSession("run-001", "node-1")).toBeDefined();

    // Kill the process
    await manager.kill("run-001", "node-1");

    // tree-kill should have been called with PID and SIGTERM
    expect(mockTreeKill).toHaveBeenCalledWith(12345, "SIGTERM", expect.any(Function));

    // Clean up by triggering onExit
    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
  });

  it("kill with custom signal passes signal to tree-kill", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    await manager.kill("run-001", "node-1", "SIGKILL");

    expect(mockTreeKill).toHaveBeenCalledWith(12345, "SIGKILL", expect.any(Function));

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
  });

  it("startTimeout fires onTimeout callback after specified delay", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    const onTimeout = vi.fn();
    manager.startTimeout("run-001", "node-1", 30, onTimeout);

    // Not fired yet
    expect(onTimeout).not.toHaveBeenCalled();

    // Advance to 30 seconds
    vi.advanceTimersByTime(30_000);

    expect(onTimeout).toHaveBeenCalledTimes(1);

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("startTimeout with timeoutSeconds=0 does not create timer", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    const onTimeout = vi.fn();
    manager.startTimeout("run-001", "node-1", 0, onTimeout);

    // Advance well past what any timer would fire
    vi.advanceTimersByTime(600_000);

    expect(onTimeout).not.toHaveBeenCalled();

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("clearTimeoutTimer prevents callback from firing", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    const onTimeout = vi.fn();
    manager.startTimeout("run-001", "node-1", 30, onTimeout);

    // Clear before it fires
    manager.clearTimeoutTimer("run-001", "node-1");

    vi.advanceTimersByTime(60_000);

    expect(onTimeout).not.toHaveBeenCalled();

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("killWithGrace sends SIGTERM then SIGKILL after 5s", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    await manager.killWithGrace("run-001", "node-1");

    // SIGTERM should have been sent
    expect(mockTreeKill).toHaveBeenCalledWith(12345, "SIGTERM", expect.any(Function));

    // SIGKILL not sent yet
    expect(mockTreeKill).toHaveBeenCalledTimes(1);

    // Advance 5s grace period
    vi.advanceTimersByTime(5000);

    // SIGKILL should now have been sent
    expect(mockTreeKill).toHaveBeenCalledTimes(2);
    expect(mockTreeKill).toHaveBeenCalledWith(12345, "SIGKILL", expect.any(Function));

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("onExit clears both timeoutTimer and killGraceTimer", async () => {
    vi.useFakeTimers();
    const { PTYManager } = await import("../runner/pty-manager.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    const onTimeout = vi.fn();

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    // Start a timeout
    manager.startTimeout("run-001", "node-1", 30, onTimeout);

    // Start a killWithGrace (sets killGraceTimer)
    await manager.killWithGrace("run-001", "node-1");
    mockTreeKill.mockClear();

    // Process exits after SIGTERM but before grace period
    expect(onExitCallback).not.toBeNull();
    onExitCallback!({ exitCode: 0 });
    onExitCallback = null;

    // Advance past both timers
    vi.advanceTimersByTime(60_000);

    // Neither callback should fire (both cleared on exit)
    expect(onTimeout).not.toHaveBeenCalled();
    // SIGKILL should NOT have been sent (grace timer cancelled)
    expect(mockTreeKill).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it("tree-kill error is caught and logged (not thrown)", async () => {
    const { PTYManager } = await import("../runner/pty-manager.js");
    const { logger } = await import("../logger.js");
    const manager = new PTYManager();

    const rawLogPath = path.join(tmpDir, "test.raw.log");
    const cleanLogPath = path.join(tmpDir, "test.clean.log");

    manager.spawn({
      runId: "run-001",
      nodeId: "node-1",
      command: "sleep 60",
      workingDir: "",
      workspaceRoot: tmpDir,
      envOverrides: {},
      rawLogPath,
      cleanLogPath,
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    // Make tree-kill return an error
    mockTreeKill.mockImplementationOnce(
      (_pid: number, _signal: string, cb?: (err?: Error) => void) => {
        if (cb) cb(new Error("No such process"));
      },
    );

    // Should not throw
    await expect(manager.kill("run-001", "node-1")).resolves.not.toThrow();

    // Should log warning
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("tree-kill"),
      expect.any(Object),
    );

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
  });
});
