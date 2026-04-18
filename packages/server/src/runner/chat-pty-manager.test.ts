import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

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

import { emitChatOutput, emitChatReady } from "../socket/run-events.js";
import { getIO } from "../socket/index.js";

describe("emitChatOutput socket helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("emits pty:output with source:'chat' to correct Socket.IO room", () => {
    emitChatOutput("run-001", "node-abc", "chat response data");

    const io = getIO();
    expect(io.to).toHaveBeenCalledWith("run:run-001:node:node-abc");
    expect(mockEmit).toHaveBeenCalledWith(
      "pty:output",
      expect.objectContaining({
        event: "pty:output",
        nodeId: "node-abc",
        source: "chat",
        data: "chat response data",
      }),
    );
  });
});

describe("emitChatReady socket helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("emits chat:ready event to run:{runId} room", () => {
    emitChatReady("run-001", "node-abc");

    const io = getIO();
    expect(io.to).toHaveBeenCalledWith("run:run-001");
    expect(mockEmit).toHaveBeenCalledWith(
      "chat:ready",
      expect.objectContaining({
        event: "chat:ready",
        runId: "run-001",
        nodeId: "node-abc",
      }),
    );
  });
});

describe("ChatPtyManager", () => {
  let onDataCallback: ((data: string) => void) | null;
  let onExitCallback: ((result: { exitCode: number }) => void) | null;
  let mockPty: {
    onData: ReturnType<typeof vi.fn>;
    onExit: ReturnType<typeof vi.fn>;
    kill: ReturnType<typeof vi.fn>;
    write: ReturnType<typeof vi.fn>;
    pid: number;
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    onDataCallback = null;
    onExitCallback = null;

    mockPty = {
      onData: vi.fn((cb: (data: string) => void) => {
        onDataCallback = cb;
      }),
      onExit: vi.fn((cb: (result: { exitCode: number }) => void) => {
        onExitCallback = cb;
      }),
      kill: vi.fn(),
      write: vi.fn(),
      pid: 99999,
    };

    // Setup mock for node-pty spawn
    const nodePty = await import("node-pty");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spawnMock = vi.mocked((nodePty as any).spawn || (nodePty as any).default.spawn);
    spawnMock.mockReturnValue(mockPty as unknown as ReturnType<typeof nodePty.spawn>);
  });

  afterEach(() => {
    // Trigger exit on any PTY sessions that were not cleaned up
    if (onExitCallback) {
      try {
        onExitCallback({ exitCode: -1 });
      } catch {
        // Ignore errors during cleanup
      }
    }
  });

  it("spawnChat creates a chatPty session with correct command and cwd (workspace path)", async () => {
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();
    const nodePty = await import("node-pty");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spawnFn = vi.mocked((nodePty as any).spawn || (nodePty as any).default.spawn);

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "claude --chat-context .chat-context-node-abc.md",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    expect(spawnFn).toHaveBeenCalledWith(
      expect.any(String), // shell path
      ["-c", "claude --chat-context .chat-context-node-abc.md"],
      expect.objectContaining({
        cwd: "/tmp/workspace",
      }),
    );

    // Clean up session
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("spawnChat uses 80ms batch flush for output (independent buffer from main PTY)", async () => {
    vi.useFakeTimers();
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    const onOutput = vi.fn();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo hello",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput,
      onExit: vi.fn(),
    });

    // Simulate PTY data
    expect(onDataCallback).not.toBeNull();
    onDataCallback!("chunk1");
    onDataCallback!("chunk2");

    // Before 80ms, onOutput should not have been called
    expect(onOutput).not.toHaveBeenCalled();

    // Advance time by 80ms
    vi.advanceTimersByTime(80);

    // Now onOutput should have been called once with accumulated data
    expect(onOutput).toHaveBeenCalledTimes(1);
    expect(onOutput).toHaveBeenCalledWith("chunk1chunk2");

    // Clean up
    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("spawnChat calls onOutput callback with batched data", async () => {
    vi.useFakeTimers();
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    const onOutput = vi.fn();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo test",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput,
      onExit: vi.fn(),
    });

    // Send data, flush, repeat
    onDataCallback!("batch1");
    vi.advanceTimersByTime(80);
    expect(onOutput).toHaveBeenCalledWith("batch1");

    onDataCallback!("batch2");
    vi.advanceTimersByTime(80);
    expect(onOutput).toHaveBeenCalledWith("batch2");
    expect(onOutput).toHaveBeenCalledTimes(2);

    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("spawnChat calls onExit callback when process exits", async () => {
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    const onExit = vi.fn();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo test",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput: vi.fn(),
      onExit,
    });

    expect(onExitCallback).not.toBeNull();
    onExitCallback!({ exitCode: 42 });
    onExitCallback = null;

    expect(onExit).toHaveBeenCalledWith(42);
  });

  it("writeChat writes message + newline to chatPty stdin", async () => {
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo test",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    manager.writeChat("run-001", "node-abc", "hello world");

    expect(mockPty.write).toHaveBeenCalledWith("hello world\n");

    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });

  it("writeChat throws when no active chat session exists", async () => {
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    expect(() => {
      manager.writeChat("run-999", "node-zzz", "hello");
    }).toThrow("No active chat session");
  });

  it("killChat sends SIGTERM via tree-kill, then SIGKILL after 5s grace", async () => {
    vi.useFakeTimers();
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo test",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    await manager.killChat("run-001", "node-abc");

    // SIGTERM should have been sent
    expect(mockTreeKill).toHaveBeenCalledWith(99999, "SIGTERM", expect.any(Function));

    // SIGKILL not sent yet
    expect(mockTreeKill).toHaveBeenCalledTimes(1);

    // Advance 5s grace period
    vi.advanceTimersByTime(5000);

    // SIGKILL should now have been sent
    expect(mockTreeKill).toHaveBeenCalledTimes(2);
    expect(mockTreeKill).toHaveBeenCalledWith(99999, "SIGKILL", expect.any(Function));

    if (onExitCallback) {
      onExitCallback({ exitCode: -1 });
      onExitCallback = null;
    }
    vi.useRealTimers();
  });

  it("killChat cleans up session from internal map", async () => {
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo test",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    expect(manager.hasSession("run-001", "node-abc")).toBe(true);

    // Exit the process (simulating tree-kill working)
    onExitCallback!({ exitCode: 0 });
    onExitCallback = null;

    expect(manager.hasSession("run-001", "node-abc")).toBe(false);
  });

  it("getSession returns active chat session or undefined", async () => {
    const { ChatPtyManager } = await import("./chat-pty-manager.js");
    const manager = new ChatPtyManager();

    // Before spawn: undefined
    expect(manager.getSession("run-001", "node-abc")).toBeUndefined();

    manager.spawnChat({
      runId: "run-001",
      nodeId: "node-abc",
      command: "echo test",
      workspacePath: "/tmp/workspace",
      envOverrides: {},
      onOutput: vi.fn(),
      onExit: vi.fn(),
    });

    // After spawn: defined
    const session = manager.getSession("run-001", "node-abc");
    expect(session).toBeDefined();
    expect(session?.nodeId).toBe("node-abc");
    expect(session?.runId).toBe("run-001");

    if (onExitCallback) {
      onExitCallback({ exitCode: 0 });
      onExitCallback = null;
    }
  });
});
