import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ChatStreamMessage, ChatCompleteMessage } from "@o-team/shared";

// ---- Hoisted mocks ----

const mockSpawnChat = vi.fn();
const mockKillChat = vi.fn().mockResolvedValue(undefined);
const mockHasSession = vi.fn().mockReturnValue(false);
const mockWriteChat = vi.fn();

vi.mock("../chat-pty-manager.js", () => ({
  chatPtyManager: {
    spawnChat: mockSpawnChat,
    killChat: mockKillChat,
    hasSession: mockHasSession,
    writeChat: mockWriteChat,
  },
}));

const mockParseLine = vi.fn();
const mockIsComplete = vi.fn().mockReturnValue(false);

const mockParseAgentEvent = vi.fn().mockReturnValue(null);

vi.mock("../json-stream-parser.js", () => ({
  JsonStreamParser: {
    parseLine: mockParseLine,
    parseAgentEvent: mockParseAgentEvent,
  },
  isComplete: mockIsComplete,
}));

const mockEmitChatMessage = vi.fn();
const mockEmitChatComplete = vi.fn();
const mockEmitPtyOutput = vi.fn();
const mockEmitRunState = vi.fn();
const mockEmitRunComplete = vi.fn();
const mockEmitChatOutput = vi.fn();
const mockEmitChatReady = vi.fn();

const mockEmitNodeActivity = vi.fn();
const mockEmitAgentActivity = vi.fn();
const mockEmitNodeState = vi.fn();

vi.mock("../../socket/run-events.js", () => ({
  emitChatMessage: mockEmitChatMessage,
  emitChatComplete: mockEmitChatComplete,
  emitPtyOutput: mockEmitPtyOutput,
  emitRunState: mockEmitRunState,
  emitRunComplete: mockEmitRunComplete,
  emitChatOutput: mockEmitChatOutput,
  emitChatReady: mockEmitChatReady,
  emitNodeActivity: mockEmitNodeActivity,
  emitAgentActivity: mockEmitAgentActivity,
  emitNodeState: mockEmitNodeState,
}));

const mockAssembleCommand = vi.fn().mockReturnValue({
  command: 'claude -p "test" --output-format stream-json --verbose',
  fullPrompt: "test",
});

vi.mock("../command-assembler.js", () => ({
  assembleCommand: mockAssembleCommand,
}));

const mockFindOne = vi.fn();
const mockUpdateOne = vi.fn().mockResolvedValue({});
const mockFindOneAndUpdate = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });

vi.mock("../../models/run.model.js", () => ({
  RunModel: {
    findOne: mockFindOne,
    updateOne: mockUpdateOne,
    findOneAndUpdate: mockFindOneAndUpdate,
  },
}));

const mockTransitionNode = vi.fn().mockResolvedValue({});

vi.mock("../node-state-machine.js", () => ({
  transitionNode: mockTransitionNode,
}));

const mockTeamFindById = vi.fn();
vi.mock("../../models/team.model.js", () => ({
  TeamModel: {
    findById: mockTeamFindById,
  },
}));

vi.mock("../../services/workspace-watcher.js", () => ({
  workspaceWatcher: {
    startWatching: vi.fn(),
    stopWatching: vi.fn(),
  },
}));

vi.mock("../context-relay.js", () => ({
  setupContext: vi.fn().mockResolvedValue(undefined),
  relayOutput: vi.fn().mockResolvedValue(true),
}));

vi.mock("../../services/log-service.js", () => ({
  truncateNodeLogs: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

// Mock fs for log stream creation and prompt.md writing
const mockWriteStream = {
  write: vi.fn(),
  end: vi.fn(),
};
vi.mock("fs", () => ({
  default: {
    mkdirSync: vi.fn(),
    createWriteStream: vi.fn(() => mockWriteStream),
    writeFileSync: vi.fn(),
    appendFileSync: vi.fn(),
  },
  mkdirSync: vi.fn(),
  createWriteStream: vi.fn(() => mockWriteStream),
  writeFileSync: vi.fn(),
  appendFileSync: vi.fn(),
}));

// Provide a mock for strip-ansi since workflow-runner imports it dynamically
vi.mock("strip-ansi", () => ({
  default: (s: string) => s.replace(/\x1b\[[0-9;]*m/g, ""),
}));

// ---- Test helpers ----

function createMockRun(overrides: Record<string, unknown> = {}) {
  return {
    runId: "run-001",
    workspaceRoot: "/tmp/workspace",
    nodes: [
      {
        id: "node-a",
        teamId: "team-1",
        teamSlug: "alpha",
        label: "Alpha Node",
        state: "PENDING",
        autoProceed: true,
        command: "",
        workingDir: "/tmp/workspace/alpha",
        timeoutSeconds: 0,
        log: {
          rawLogPath: "/tmp/logs/node-a.raw.log",
          cleanLogPath: "/tmp/logs/node-a.clean.log",
          exitCode: null,
          startedAt: null,
          finishedAt: null,
        },
      },
    ],
    workflowSnapshot: {
      nodes: [
        {
          id: "node-a",
          config: {
            prompt: "Do the thing",
            envOverrides: { FOO: "bar" },
          },
        },
      ],
    },
    ...overrides,
  };
}

function createMockFindOne(run: ReturnType<typeof createMockRun> | null) {
  return vi.fn(() => ({
    exec: vi.fn().mockResolvedValue(run),
  }));
}

// ---- Tests ----

describe("WorkflowRunner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // Default TeamModel stub: no entrySkill (null) for team lookups used by resolveEntrySkill
    mockTeamFindById.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({ entrySkill: null }),
        }),
      }),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("startNode - ChatPtyManager integration", () => {
    it("calls chatPtyManager.spawnChat (not ptyManager.spawn) with correct runId, nodeId, command, workspacePath", async () => {
      const run = createMockRun();
      mockFindOne.mockImplementation(createMockFindOne(run));

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      expect(mockSpawnChat).toHaveBeenCalledTimes(1);
      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      expect(spawnArgs.runId).toBe("run-001");
      expect(spawnArgs.nodeId).toBe("node-a");
      expect(spawnArgs.workspacePath).toBe("/tmp/workspace/alpha");
      // Single node → hasUpstream=false, isLastNode=true
      expect(mockAssembleCommand).toHaveBeenCalledWith(
        "run-001",
        true,
        "Do the thing",
        false,
        true,
        false,
        expect.objectContaining({ entrySkill: null }),
      );
    });

    it("onLine callback calls JsonStreamParser.parseLine per line and emits chat:message for ChatStreamMessage", async () => {
      const run = createMockRun();
      mockFindOne.mockImplementation(createMockFindOne(run));

      const textMessage: ChatStreamMessage = {
        runId: "run-001",
        nodeId: "node-a",
        contentType: "text",
        text: "Hello",
      };
      mockParseLine.mockReturnValue(textMessage);
      mockIsComplete.mockReturnValue(false);

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      // Extract onLine callback from spawnChat call
      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      expect(spawnArgs.onLine).toBeDefined();

      // Call onLine with a line
      spawnArgs.onLine('{"type":"assistant","message":{"content":[{"type":"text","text":"Hello"}]}}');

      expect(mockParseLine).toHaveBeenCalledWith(
        '{"type":"assistant","message":{"content":[{"type":"text","text":"Hello"}]}}',
        "run-001",
        "node-a",
      );
      expect(mockEmitChatMessage).toHaveBeenCalledWith("run-001", "node-a", textMessage);
    });

    it("onLine callback calls emitChatComplete for ChatCompleteMessage results", async () => {
      const run = createMockRun();
      mockFindOne.mockImplementation(createMockFindOne(run));

      const completeMessage: ChatCompleteMessage = {
        runId: "run-001",
        nodeId: "node-a",
        result: "Done",
        durationMs: 1000,
        costUsd: 0.01,
        isError: false,
        numTurns: 1,
      };
      mockParseLine.mockReturnValue(completeMessage);
      mockIsComplete.mockReturnValue(true);

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      spawnArgs.onLine('{"type":"result"}');

      expect(mockEmitChatComplete).toHaveBeenCalledWith("run-001", "node-a", completeMessage);
      expect(mockEmitChatMessage).not.toHaveBeenCalled();
    });

    it("onLine callback handles array returns from parseLine by emitting each", async () => {
      const run = createMockRun();
      mockFindOne.mockImplementation(createMockFindOne(run));

      const messages: ChatStreamMessage[] = [
        { runId: "run-001", nodeId: "node-a", contentType: "text", text: "Part 1" },
        { runId: "run-001", nodeId: "node-a", contentType: "tool_use", toolName: "read_file" },
      ];
      mockParseLine.mockReturnValue(messages);
      mockIsComplete.mockReturnValue(false);

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      spawnArgs.onLine('{"type":"assistant","message":{"content":[...]}}');

      expect(mockEmitChatMessage).toHaveBeenCalledTimes(2);
      expect(mockEmitChatMessage).toHaveBeenCalledWith("run-001", "node-a", messages[0]);
      expect(mockEmitChatMessage).toHaveBeenCalledWith("run-001", "node-a", messages[1]);
    });

    it("onLine callback ignores null returns from parseLine", async () => {
      const run = createMockRun();
      mockFindOne.mockImplementation(createMockFindOne(run));

      mockParseLine.mockReturnValue(null);

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      spawnArgs.onLine("some non-json line");

      expect(mockEmitChatMessage).not.toHaveBeenCalled();
      expect(mockEmitChatComplete).not.toHaveBeenCalled();
    });
  });

  describe("followUpPrompt", () => {
    it("throws ServiceError when node state is not PAUSED_FOR_REVIEW", async () => {
      const run = createMockRun({
        nodes: [
          {
            id: "node-a",
            state: "RUNNING",
            workingDir: "/tmp/workspace/alpha",
            log: { rawLogPath: "", cleanLogPath: "", exitCode: null, startedAt: null, finishedAt: null },
            timeoutSeconds: 0,
            autoProceed: true,
            command: "",
            teamId: "t1",
            teamSlug: "alpha",
            label: "Alpha",
          },
        ],
      });
      mockFindOne.mockImplementation(createMockFindOne(run));

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await expect(
        runner.followUpPrompt("run-001", "node-a", "What happened?"),
      ).rejects.toThrow("not in PAUSED_FOR_REVIEW state");
    });

    it("kills existing chat session before spawning new one when hasSession returns true", async () => {
      const run = createMockRun({
        nodes: [
          {
            id: "node-a",
            state: "PAUSED_FOR_REVIEW",
            workingDir: "/tmp/workspace/alpha",
            log: { rawLogPath: "", cleanLogPath: "", exitCode: null, startedAt: null, finishedAt: null },
            timeoutSeconds: 0,
            autoProceed: false,
            command: "",
            teamId: "t1",
            teamSlug: "alpha",
            label: "Alpha",
          },
        ],
      });
      mockFindOne.mockImplementation(createMockFindOne(run));
      mockHasSession.mockReturnValue(true);

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.followUpPrompt("run-001", "node-a", "What happened?");

      expect(mockKillChat).toHaveBeenCalledWith("run-001", "node-a");
      expect(mockSpawnChat).toHaveBeenCalledTimes(1);
    });

    it("calls chatPtyManager.spawnChat with assembleCommand(false, prompt)", async () => {
      const run = createMockRun({
        nodes: [
          {
            id: "node-a",
            state: "PAUSED_FOR_REVIEW",
            workingDir: "/tmp/workspace/alpha",
            log: { rawLogPath: "", cleanLogPath: "", exitCode: null, startedAt: null, finishedAt: null },
            timeoutSeconds: 0,
            autoProceed: false,
            command: "",
            teamId: "t1",
            teamSlug: "alpha",
            label: "Alpha",
          },
        ],
      });
      mockFindOne.mockImplementation(createMockFindOne(run));
      mockHasSession.mockReturnValue(false);

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.followUpPrompt("run-001", "node-a", "Fix the bug");

      // Single node → hasUpstream=false, isLastNode=true, isFollowUp=true
      expect(mockAssembleCommand).toHaveBeenCalledWith(
        "run-001",
        false,
        "Fix the bug",
        false,
        true,
        true,
        expect.objectContaining({ entrySkill: null }),
      );
      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      expect(spawnArgs.runId).toBe("run-001");
      expect(spawnArgs.nodeId).toBe("node-a");
      expect(spawnArgs.workspacePath).toBe("/tmp/workspace/alpha");
    });
  });

  describe("timeout handling", () => {
    it("timeout timer fires and calls chatPtyManager.killChat + transitionNode to ERROR when timeoutSeconds > 0", async () => {
      const run = createMockRun({
        nodes: [
          {
            id: "node-a",
            state: "PENDING",
            autoProceed: true,
            command: "",
            workingDir: "/tmp/workspace/alpha",
            timeoutSeconds: 30,
            teamId: "t1",
            teamSlug: "alpha",
            label: "Alpha",
            log: {
              rawLogPath: "/tmp/logs/node-a.raw.log",
              cleanLogPath: "/tmp/logs/node-a.clean.log",
              exitCode: null,
              startedAt: null,
              finishedAt: null,
            },
          },
        ],
      });
      mockFindOne.mockImplementation(createMockFindOne(run));

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      // Advance timer to trigger timeout
      vi.advanceTimersByTime(30 * 1000);

      // Wait for async timeout handler to execute
      await vi.runAllTimersAsync();

      expect(mockKillChat).toHaveBeenCalledWith("run-001", "node-a");
      expect(mockTransitionNode).toHaveBeenCalledWith(
        "run-001",
        "node-a",
        "RUNNING",
        "ERROR",
        expect.objectContaining({ errorMessage: expect.stringContaining("timeout") }),
      );
    });

    it("handleNodeExit clears timeout timer via clearTimeout", async () => {
      const run = createMockRun({
        nodes: [
          {
            id: "node-a",
            state: "PENDING",
            autoProceed: true,
            command: "",
            workingDir: "/tmp/workspace/alpha",
            timeoutSeconds: 60,
            teamId: "t1",
            teamSlug: "alpha",
            label: "Alpha",
            log: {
              rawLogPath: "/tmp/logs/node-a.raw.log",
              cleanLogPath: "/tmp/logs/node-a.clean.log",
              exitCode: null,
              startedAt: null,
              finishedAt: null,
            },
          },
        ],
      });
      mockFindOne.mockImplementation(createMockFindOne(run));

      const { WorkflowRunner } = await import("../workflow-runner.js");
      const runner = new WorkflowRunner();

      await runner.start("run-001");

      // Simulate onExit callback firing (process exits before timeout)
      const spawnArgs = mockSpawnChat.mock.calls[0][0];
      spawnArgs.onExit(0);

      // Wait for handleNodeExit async operations
      await vi.runAllTimersAsync();

      // Now advance timer past timeout — killChat should NOT be called for timeout
      // because the timer was cleared
      vi.advanceTimersByTime(60 * 1000);

      // killChat should not have been called by timeout (only possibly by handleNodeExit flow)
      // The key assertion is that no timeout-triggered killChat happened
      expect(mockKillChat).not.toHaveBeenCalled();
    });
  });
});
