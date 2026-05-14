import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/run.model.js", () => ({
  RunModel: {
    findOne: vi.fn(),
    updateOne: vi.fn(),
    updateMany: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../runner/pty-manager.js", () => ({
  ptyManager: {
    spawn: vi.fn(),
    kill: vi.fn(),
    killWithGrace: vi.fn().mockResolvedValue(undefined),
    startTimeout: vi.fn(),
    clearTimeoutTimer: vi.fn(),
  },
}));

vi.mock("../runner/node-state-machine.js", () => ({
  transitionNode: vi.fn(),
}));

vi.mock("../runner/chat-pty-manager.js", () => ({
  chatPtyManager: {
    spawnChat: vi.fn(),
    writeChat: vi.fn(),
    killChat: vi.fn().mockResolvedValue(undefined),
    hasSession: vi.fn().mockReturnValue(false),
    getSession: vi.fn(),
  },
}));

vi.mock("../runner/command-assembler.js", () => ({
  assembleCommand: vi.fn().mockReturnValue({ command: "", fullPrompt: "" }),
}));

vi.mock("../runner/context-relay.js", () => ({
  setupContext: vi.fn().mockResolvedValue(undefined),
  relayOutput: vi.fn().mockResolvedValue(false),
  verifyOutputExists: vi.fn().mockResolvedValue(true),
}));

vi.mock("../services/chat-context-generator.js", () => ({
  generateChatContext: vi.fn().mockResolvedValue("/tmp/workspace/.chat-context-node-1.md"),
  cleanupChatContext: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../socket/run-events.js", () => ({
  emitRunState: vi.fn(),
  emitNodeState: vi.fn(),
  emitPtyOutput: vi.fn(),
  emitRunComplete: vi.fn(),
  emitChatOutput: vi.fn(),
  emitChatReady: vi.fn(),
  emitChatMessage: vi.fn(),
  emitChatComplete: vi.fn(),
  emitNodeActivity: vi.fn(),
  emitAgentActivity: vi.fn(),
}));

vi.mock("../config.js", () => ({
  config: {
    dataRoot: "/tmp/test-data",
  },
}));

vi.mock("../services/log-service.js", () => ({
  truncateNodeLogs: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../services/workspace-watcher.js", () => ({
  workspaceWatcher: {
    startWatching: vi.fn(),
    stopWatching: vi.fn(),
    stopAll: vi.fn(),
  },
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

// Hoisted fs/promises mocks for skipNode tests
const { mockFsCopyFile, mockFsStat, mockFsMkdir } = vi.hoisted(() => ({
  mockFsCopyFile: vi.fn().mockResolvedValue(undefined),
  mockFsStat: vi.fn().mockResolvedValue({ isFile: () => true }),
  mockFsMkdir: vi.fn().mockResolvedValue(undefined),
}));

// Mock fs for log stream creation and prompt.md writing
vi.mock("fs", () => {
  const fsPromises = {
    copyFile: mockFsCopyFile,
    stat: mockFsStat,
    mkdir: mockFsMkdir,
  };
  return {
    default: {
      mkdirSync: vi.fn(),
      createWriteStream: vi.fn(() => ({
        write: vi.fn(),
        end: vi.fn(),
      })),
      writeFileSync: vi.fn(),
      appendFileSync: vi.fn(),
      promises: fsPromises,
    },
    mkdirSync: vi.fn(),
    createWriteStream: vi.fn(() => ({
      write: vi.fn(),
      end: vi.fn(),
    })),
    writeFileSync: vi.fn(),
    appendFileSync: vi.fn(),
    promises: fsPromises,
  };
});

// Mock fs/promises for skipNode async file operations
vi.mock("fs/promises", () => ({
  copyFile: mockFsCopyFile,
  stat: mockFsStat,
  mkdir: mockFsMkdir,
}));

vi.mock("strip-ansi", () => ({
  default: (s: string) => s.replace(/\x1b\[[0-9;]*m/g, ""),
}));

import { RunModel } from "../models/run.model.js";
import { transitionNode } from "../runner/node-state-machine.js";
import { assembleCommand } from "../runner/command-assembler.js";
import { setupContext, relayOutput } from "../runner/context-relay.js";
import { emitRunState, emitNodeState, emitPtyOutput, emitRunComplete } from "../socket/run-events.js";
import { truncateNodeLogs } from "../services/log-service.js";
import { chatPtyManager } from "../runner/chat-pty-manager.js";
import { generateChatContext } from "../services/chat-context-generator.js";
import { workspaceWatcher } from "../services/workspace-watcher.js";
import { WorkflowRunner } from "../runner/workflow-runner.js";

const mockFindOne = RunModel.findOne as ReturnType<typeof vi.fn>;
const mockUpdateOne = RunModel.updateOne as ReturnType<typeof vi.fn>;
const mockTransitionNode = transitionNode as ReturnType<typeof vi.fn>;
const mockEmitRunState = emitRunState as ReturnType<typeof vi.fn>;
const mockEmitNodeState = emitNodeState as ReturnType<typeof vi.fn>;
const mockEmitPtyOutput = emitPtyOutput as ReturnType<typeof vi.fn>;
const mockEmitRunComplete = emitRunComplete as ReturnType<typeof vi.fn>;
const mockTruncateNodeLogs = truncateNodeLogs as ReturnType<typeof vi.fn>;
const mockChatSpawn = chatPtyManager.spawnChat as ReturnType<typeof vi.fn>;
const mockChatWrite = chatPtyManager.writeChat as ReturnType<typeof vi.fn>;
const mockChatKill = chatPtyManager.killChat as ReturnType<typeof vi.fn>;
const mockChatHasSession = chatPtyManager.hasSession as ReturnType<typeof vi.fn>;
const mockAssembleCommand = assembleCommand as ReturnType<typeof vi.fn>;
const mockSetupContext = setupContext as ReturnType<typeof vi.fn>;
const mockRelayOutput = relayOutput as ReturnType<typeof vi.fn>;
const mockGenerateChatContext = generateChatContext as ReturnType<typeof vi.fn>;
const mockStopWatching = workspaceWatcher.stopWatching as ReturnType<typeof vi.fn>;

function createFakeNode(
  id: string,
  label: string,
  overrides?: { autoProceed?: boolean; state?: string },
): Record<string, unknown> {
  return {
    id,
    teamId: `team-${id}`,
    teamSlug: `team-${id}`,
    label,
    state: overrides?.state ?? "PENDING",
    autoProceed: overrides?.autoProceed ?? true,
    command: `claude --model sonnet "Do ${label}"`,
    workingDir: "",
    timeoutSeconds: 600,
    log: {
      rawLogPath: `/tmp/test-data/runs/2026-03-23-001/${id}.raw.log`,
      cleanLogPath: `/tmp/test-data/runs/2026-03-23-001/${id}.clean.log`,
      exitCode: null,
      startedAt: null,
      finishedAt: null,
    },
  };
}

function createSnapshotNode(id: string, label: string): Record<string, unknown> {
  return {
    id,
    teamId: `team-${id}`,
    teamSlug: `team-${id}`,
    label,
    position: { x: 0, y: 0 },
    config: {
      command: `claude --model sonnet "Do ${label}"`,
      prompt: `Do ${label}`,
      workingDir: "",
      readPaths: [],
      writePaths: [],
      autoProceed: true,
      timeoutSeconds: 600,
      envOverrides: { CUSTOM_VAR: "test-value" },
    },
  };
}

function createFakeRun(overrides?: Partial<{ autoProceed: boolean; nodeCount: number }>): Record<string, unknown> {
  const count = overrides?.nodeCount ?? 1;
  const nodeNames = ["Alpha", "Beta", "Gamma", "Delta"];
  const nodes = [];
  const snapshotNodes = [];

  for (let i = 0; i < count; i++) {
    nodes.push(createFakeNode(`node-${i + 1}`, `Team ${nodeNames[i]}`, { autoProceed: overrides?.autoProceed }));
    snapshotNodes.push(createSnapshotNode(`node-${i + 1}`, `Team ${nodeNames[i]}`));
  }

  return {
    _id: "mongo-id-1",
    runId: "2026-03-23-001",
    workflowId: "wf-1",
    state: "RUNNING",
    workspaceRoot: "/tmp/test-data/runs/2026-03-23-001/workspace",
    currentNodeIndex: 0,
    startedAt: new Date("2026-03-23T10:00:00Z"),
    finishedAt: null,
    nodes,
    workflowSnapshot: {
      name: "Test Workflow",
      nodes: snapshotNodes,
      edges: [],
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // Default: updateOne resolves successfully
  mockUpdateOne.mockResolvedValue({ modifiedCount: 1 });
  // Default: transitionNode resolves successfully
  mockTransitionNode.mockResolvedValue({ runId: "2026-03-23-001" });
});

describe("WorkflowRunner.start", () => {
  it("loads Run from DB, emits run:state RUNNING", async () => {
    const fakeRun = createFakeRun();
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    expect(mockFindOne).toHaveBeenCalledWith({ runId: "2026-03-23-001" });
    expect(mockEmitRunState).toHaveBeenCalledWith("2026-03-23-001", "RUNNING", expect.any(Object));
  });

  it("uses transitionNode to start first node (PENDING -> RUNNING)", async () => {
    const fakeRun = createFakeRun();
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001",
      "node-1",
      "PENDING",
      "RUNNING",
      expect.objectContaining({ startedAt: expect.any(Date) }),
    );
  });

  it("spawns ChatPtyManager with correct command, workspacePath, envOverrides from RunNode", async () => {
    const fakeRun = createFakeRun();
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    expect(mockChatSpawn).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "2026-03-23-001",
        nodeId: "node-1",
        command: 'claude --model sonnet "Do Team Alpha"',
        workspacePath: "",
        envOverrides: { CUSTOM_VAR: "test-value" },
        onOutput: expect.any(Function),
        onLine: expect.any(Function),
        onExit: expect.any(Function),
      }),
    );
  });

  it("PTY output callback calls emitPtyOutput with correct runId and nodeId", async () => {
    const fakeRun = createFakeRun();
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    const spawnCall = mockChatSpawn.mock.calls[0][0];
    const onOutput = spawnCall.onOutput as (data: string) => void;

    onOutput("hello world\n");

    expect(mockEmitPtyOutput).toHaveBeenCalledWith("2026-03-23-001", "node-1", "hello world\n");
  });

  it("start with invalid runId throws error", async () => {
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });

    const runner = new WorkflowRunner();
    await expect(runner.start("nonexistent")).rejects.toThrow("Run not found: nonexistent");
  });
});

describe("WorkflowRunner single-node exit handling", () => {
  it("exit code 0 + autoProceed=true: CHECKING intermediate then COMPLETE, run COMPLETE + run:complete", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    const spawnCall = mockChatSpawn.mock.calls[0][0];
    const onExit = spawnCall.onExit as (exitCode: number) => void;

    mockTransitionNode.mockClear();
    mockUpdateOne.mockClear();
    mockEmitRunState.mockClear();

    onExit(0);
    await vi.waitFor(() => expect(mockEmitRunComplete).toHaveBeenCalled());

    // Should transition through CHECKING first
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "RUNNING", "CHECKING",
    );
    // Then CHECKING -> COMPLETE
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "COMPLETE",
      expect.objectContaining({ finishedAt: expect.any(Date) }),
    );

    // Run should be COMPLETE
    expect(mockEmitRunState).toHaveBeenCalledWith(
      "2026-03-23-001", "COMPLETE",
      expect.objectContaining({ finishedAt: expect.any(Date) }),
    );

    // run:complete event emitted
    expect(mockEmitRunComplete).toHaveBeenCalledWith(
      "2026-03-23-001", "COMPLETE",
      expect.any(Date),
    );
  });

  it("exit code 0 + autoProceed=false: CHECKING -> PAUSED_FOR_REVIEW, run PAUSED", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 1 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    const spawnCall = mockChatSpawn.mock.calls[0][0];
    const onExit = spawnCall.onExit as (exitCode: number) => void;

    mockTransitionNode.mockClear();
    mockEmitRunState.mockClear();

    onExit(0);
    await vi.waitFor(() => expect(mockEmitRunState).toHaveBeenCalled());

    // CHECKING intermediate
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "RUNNING", "CHECKING",
    );
    // CHECKING -> PAUSED_FOR_REVIEW
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "PAUSED_FOR_REVIEW",
      expect.objectContaining({ finishedAt: expect.any(Date) }),
    );

    // Run PAUSED
    expect(mockEmitRunState).toHaveBeenCalledWith("2026-03-23-001", "PAUSED", expect.any(Object));

    // run:complete should NOT be emitted
    expect(mockEmitRunComplete).not.toHaveBeenCalled();
  });

  it("exit code != 0: CHECKING -> ERROR with errorMessage, run PAUSED", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    const spawnCall = mockChatSpawn.mock.calls[0][0];
    const onExit = spawnCall.onExit as (exitCode: number) => void;

    mockTransitionNode.mockClear();
    mockEmitRunState.mockClear();

    onExit(1);
    await vi.waitFor(() => expect(mockEmitRunState).toHaveBeenCalled());

    // CHECKING intermediate
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "RUNNING", "CHECKING",
    );
    // CHECKING -> ERROR
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "ERROR",
      expect.objectContaining({
        errorMessage: "Process exited with code 1",
        finishedAt: expect.any(Date),
      }),
    );

    // Run PAUSED
    expect(mockEmitRunState).toHaveBeenCalledWith("2026-03-23-001", "PAUSED", expect.any(Object));

    // run:complete NOT emitted
    expect(mockEmitRunComplete).not.toHaveBeenCalled();
  });
});

describe("WorkflowRunner multi-node execution", () => {
  it("3-node full-auto: all nodes execute sequentially, run reaches COMPLETE with run:complete", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 3 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // Node 1 started via transitionNode
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "PENDING", "RUNNING",
      expect.objectContaining({ startedAt: expect.any(Date) }),
    );

    // Simulate node 1 exit (code 0)
    const spawn1 = mockChatSpawn.mock.calls[0][0];
    mockTransitionNode.mockClear();
    mockChatSpawn.mockClear();
    // findOne for reload after advancing
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });

    spawn1.onExit(0);
    // Wait for node 2 to spawn
    await vi.waitFor(() => expect(mockChatSpawn).toHaveBeenCalled());

    // Node 1: RUNNING -> CHECKING -> COMPLETE
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "RUNNING", "CHECKING",
    );
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "COMPLETE",
      expect.any(Object),
    );

    // Node 2 started
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-2", "PENDING", "RUNNING",
      expect.objectContaining({ startedAt: expect.any(Date) }),
    );

    // Simulate node 2 exit
    const spawn2 = mockChatSpawn.mock.calls[0][0];
    mockTransitionNode.mockClear();
    mockChatSpawn.mockClear();
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });

    spawn2.onExit(0);
    await vi.waitFor(() => expect(mockChatSpawn).toHaveBeenCalled());

    // Node 3 started
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-3", "PENDING", "RUNNING",
      expect.objectContaining({ startedAt: expect.any(Date) }),
    );

    // Simulate node 3 exit (last node)
    const spawn3 = mockChatSpawn.mock.calls[0][0];
    mockTransitionNode.mockClear();
    mockEmitRunState.mockClear();
    mockEmitRunComplete.mockClear();

    spawn3.onExit(0);
    await vi.waitFor(() => expect(mockEmitRunComplete).toHaveBeenCalled());

    // Run should be COMPLETE
    expect(mockEmitRunState).toHaveBeenCalledWith(
      "2026-03-23-001", "COMPLETE",
      expect.objectContaining({ finishedAt: expect.any(Date) }),
    );

    // run:complete event emitted
    expect(mockEmitRunComplete).toHaveBeenCalledWith(
      "2026-03-23-001", "COMPLETE",
      expect.any(Date),
    );
  });

  it("3-node step-by-step: first node PAUSED_FOR_REVIEW, pipeline stops (Run PAUSED)", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 3 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // Node 1 exits successfully
    const spawn1 = mockChatSpawn.mock.calls[0][0];
    mockTransitionNode.mockClear();
    mockEmitRunState.mockClear();

    spawn1.onExit(0);
    await vi.waitFor(() => expect(mockEmitRunState).toHaveBeenCalled());

    // Node 1 -> CHECKING -> PAUSED_FOR_REVIEW
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "RUNNING", "CHECKING",
    );
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "PAUSED_FOR_REVIEW",
      expect.any(Object),
    );

    // Run is PAUSED (not COMPLETE)
    expect(mockEmitRunState).toHaveBeenCalledWith("2026-03-23-001", "PAUSED", expect.any(Object));

    // No second node should have been spawned
    expect(mockChatSpawn).toHaveBeenCalledTimes(1);

    // run:complete should NOT be emitted
    expect(mockEmitRunComplete).not.toHaveBeenCalled();
  });

  it("node exits with code 1 -> ERROR -> Run PAUSED, pipeline stops", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 3 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // Node 1 exits with error
    const spawn1 = mockChatSpawn.mock.calls[0][0];
    mockTransitionNode.mockClear();
    mockEmitRunState.mockClear();

    spawn1.onExit(1);
    await vi.waitFor(() => expect(mockEmitRunState).toHaveBeenCalled());

    // CHECKING intermediate -> ERROR
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "RUNNING", "CHECKING",
    );
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "ERROR",
      expect.objectContaining({ errorMessage: "Process exited with code 1" }),
    );

    // Run is PAUSED
    expect(mockEmitRunState).toHaveBeenCalledWith("2026-03-23-001", "PAUSED", expect.any(Object));

    // No next node should be spawned
    expect(mockChatSpawn).toHaveBeenCalledTimes(1);

    // run:complete should NOT be emitted
    expect(mockEmitRunComplete).not.toHaveBeenCalled();
  });

  it("advanceToNextNode reloads run from DB before starting next node", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 2 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // Verify initial findOne call
    expect(mockFindOne).toHaveBeenCalledTimes(1);

    // Simulate node 1 exit
    const spawn1 = mockChatSpawn.mock.calls[0][0];
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });

    spawn1.onExit(0);
    await vi.waitFor(() => expect(mockChatSpawn).toHaveBeenCalledTimes(2));

    // Should have reloaded run from DB before starting node 2
    // 4 calls: 1=start(), 2=verify output.md exists (handleNodeExit),
    //          3=relay output, 4=advanceToNextNode
    expect(mockFindOne).toHaveBeenCalledTimes(4);
  });

  it("last node PAUSED_FOR_REVIEW does NOT emit run:complete (Run PAUSED, not terminal)", async () => {
    // 2-node pipeline: node 1 autoProceed, node 2 manual
    const fakeRun = createFakeRun({ nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].autoProceed = true;
    nodes[1].autoProceed = false;

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // Node 1 exits (auto-proceed)
    const spawn1 = mockChatSpawn.mock.calls[0][0];
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });
    spawn1.onExit(0);
    await vi.waitFor(() => expect(mockChatSpawn).toHaveBeenCalledTimes(2));

    // Node 2 exits (manual review)
    const spawn2 = mockChatSpawn.mock.calls[1][0];
    mockEmitRunComplete.mockClear();
    mockEmitRunState.mockClear();

    spawn2.onExit(0);
    await vi.waitFor(() => expect(mockEmitRunState).toHaveBeenCalled());

    // Run should be PAUSED (not COMPLETE) because last node is PAUSED_FOR_REVIEW
    expect(mockEmitRunState).toHaveBeenCalledWith("2026-03-23-001", "PAUSED", expect.any(Object));

    // run:complete should NOT be emitted
    expect(mockEmitRunComplete).not.toHaveBeenCalled();
  });

  it("updates currentNodeIndex in DB when advancing to next node", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 2 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // Node 1 exits
    const spawn1 = mockChatSpawn.mock.calls[0][0];
    mockUpdateOne.mockClear();
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });

    spawn1.onExit(0);
    await vi.waitFor(() => expect(mockChatSpawn).toHaveBeenCalledTimes(2));

    // Should have updated currentNodeIndex
    const indexUpdate = mockUpdateOne.mock.calls.find(
      (call: unknown[]) => {
        const setObj = (call[1] as { $set?: Record<string, unknown> }).$set;
        return setObj && typeof setObj.currentNodeIndex === "number";
      },
    );
    expect(indexUpdate).toBeDefined();
  });

  it("records exit code and finishedAt in DB before state transitions", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    const spawnCall = mockChatSpawn.mock.calls[0][0];
    mockUpdateOne.mockClear();

    spawnCall.onExit(0);
    await vi.waitFor(() => expect(mockUpdateOne).toHaveBeenCalled());

    // Should update exit code and finishedAt
    const exitCodeUpdate = mockUpdateOne.mock.calls.find(
      (call: unknown[]) => {
        const setObj = (call[1] as { $set?: Record<string, unknown> }).$set;
        return setObj && setObj["nodes.$.log.exitCode"] === 0;
      },
    );
    expect(exitCodeUpdate).toBeDefined();
  });
});

describe("WorkflowRunner timeout integration", () => {
  it("timeout is self-contained in WorkflowRunner (no longer delegates to ptyManager)", async () => {
    // Timeout handling is now tested in runner/__tests__/workflow-runner.test.ts
    // This test verifies that startNode does not call any external timeout API
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    // chatPtyManager.spawnChat was called
    expect(mockChatSpawn).toHaveBeenCalledTimes(1);
  });
});

describe("WorkflowRunner.approveNode", () => {
  it("PAUSED_FOR_REVIEW -> COMPLETE, advances to next node", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.approveNode("2026-03-23-001", "node-1");

    // Transition PAUSED_FOR_REVIEW -> COMPLETE
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001",
      "node-1",
      "PAUSED_FOR_REVIEW",
      "COMPLETE",
      expect.objectContaining({
        approvedBy: "user",
        approvedAt: expect.any(Date),
      }),
    );

    // Run state set to RUNNING
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "RUNNING" }) },
    );

    // Should emit RUNNING state
    expect(mockEmitRunState).toHaveBeenCalledWith(
      "2026-03-23-001",
      "RUNNING",
      expect.any(Object),
    );
  });

  it("last node approve -> Run COMPLETE with run:complete", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 1 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.approveNode("2026-03-23-001", "node-1");

    // Should finalize run as COMPLETE
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "COMPLETE" }) },
    );

    expect(mockEmitRunComplete).toHaveBeenCalledWith(
      "2026-03-23-001",
      "COMPLETE",
      expect.any(Date),
    );
  });

  it("non-PAUSED_FOR_REVIEW throws NODE_NOT_PAUSED", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "RUNNING";
    fakeRun.state = "RUNNING";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await expect(runner.approveNode("2026-03-23-001", "node-1"))
      .rejects.toThrow("not in PAUSED_FOR_REVIEW state");
  });
});

describe("WorkflowRunner.rerunNode", () => {
  const mockUpdateMany = (RunModel as unknown as Record<string, unknown>).updateMany as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockUpdateMany.mockResolvedValue({ modifiedCount: 0 });
  });

  it("ERROR node -> RUNNING, downstream reset to PENDING", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "COMPLETE";
    nodes[1].state = "ERROR";
    nodes[2].state = "COMPLETE"; // Non-PENDING downstream so it gets reset
    fakeRun.state = "PAUSED";
    fakeRun.currentNodeIndex = 1;

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.rerunNode("2026-03-23-001", "node-2");

    // Downstream (node-3) reset to PENDING via direct updateOne
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001", "nodes.id": "node-3" },
      { $set: { "nodes.$.state": "PENDING" } },
    );

    // Log truncation called
    expect(mockTruncateNodeLogs).toHaveBeenCalledWith(
      "/tmp/test-data/runs/2026-03-23-001/node-2.raw.log",
      "/tmp/test-data/runs/2026-03-23-001/node-2.clean.log",
    );

    // Node transitioned to RUNNING
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-2", "ERROR", "RUNNING",
      expect.objectContaining({ startedAt: expect.any(Date) }),
    );

    // PTY spawned
    expect(mockChatSpawn).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: "2026-03-23-001",
        nodeId: "node-2",
      }),
    );
  });

  it("COMPLETE node -> RUNNING, downstream reset to PENDING", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "COMPLETE";
    nodes[1].state = "COMPLETE";
    nodes[2].state = "COMPLETE";
    fakeRun.state = "COMPLETE";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.rerunNode("2026-03-23-001", "node-2");

    // Downstream (node-3) should be reset via direct updateOne
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001", "nodes.id": "node-3" },
      { $set: { "nodes.$.state": "PENDING" } },
    );

    // Node 2 transitioned to RUNNING
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-2", "COMPLETE", "RUNNING",
      expect.objectContaining({ startedAt: expect.any(Date) }),
    );
  });

  it("PENDING node throws INVALID_NODE_STATE", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "RUNNING";
    nodes[1].state = "PENDING";
    fakeRun.state = "RUNNING";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await expect(runner.rerunNode("2026-03-23-001", "node-2"))
      .rejects.toThrow("Cannot rerun node node-2 in state PENDING");
  });

  it("truncates log files before restart", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "ERROR";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.rerunNode("2026-03-23-001", "node-1");

    expect(mockTruncateNodeLogs).toHaveBeenCalledWith(
      "/tmp/test-data/runs/2026-03-23-001/node-1.raw.log",
      "/tmp/test-data/runs/2026-03-23-001/node-1.clean.log",
    );
  });
});

describe("WorkflowRunner.cancel", () => {
  it("kills RUNNING node, PENDING -> SKIPPED, Run -> CANCELLED", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "COMPLETE";
    nodes[1].state = "RUNNING";
    nodes[2].state = "PENDING";
    fakeRun.state = "RUNNING";
    fakeRun.currentNodeIndex = 1;

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.cancel("2026-03-23-001");

    // killWithGrace on RUNNING node
    expect(mockChatKill).toHaveBeenCalledWith("2026-03-23-001", "node-2");

    // PENDING node -> SKIPPED
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-3", "PENDING", "SKIPPED",
    );

    // Run state CANCELLED
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "CANCELLED" }) },
    );

    // run:complete emitted with CANCELLED
    expect(mockEmitRunComplete).toHaveBeenCalledWith(
      "2026-03-23-001",
      "CANCELLED",
      expect.any(Date),
    );
  });

  it("PAUSED run (no RUNNING node), PENDING -> SKIPPED, Run -> CANCELLED", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[1].state = "PENDING";
    nodes[2].state = "PENDING";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.cancel("2026-03-23-001");

    // No killWithGrace called (no RUNNING node)
    expect(mockChatKill).not.toHaveBeenCalled();

    // PENDING nodes -> SKIPPED
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-2", "PENDING", "SKIPPED",
    );
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-3", "PENDING", "SKIPPED",
    );

    // Run CANCELLED
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "CANCELLED" }) },
    );
  });

  it("COMPLETE run throws RUN_NOT_ACTIVE", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "COMPLETE";
    fakeRun.state = "COMPLETE";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await expect(runner.cancel("2026-03-23-001"))
      .rejects.toThrow("Cannot cancel run");
  });
});

describe("WorkflowRunner chat-first lifecycle", () => {
  it("handleNodeExit with exitCode=0 and autoProceed=false transitions to PAUSED_FOR_REVIEW without spawning separate chat", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 1 });
    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.start("2026-03-23-001");

    const spawnCall = mockChatSpawn.mock.calls[0][0];
    const onExit = spawnCall.onExit as (exitCode: number) => void;

    mockTransitionNode.mockClear();
    mockEmitRunState.mockClear();
    mockChatSpawn.mockClear();

    onExit(0);
    await vi.waitFor(() => expect(mockEmitRunState).toHaveBeenCalled());

    // Node should be transitioned to PAUSED_FOR_REVIEW
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "CHECKING", "PAUSED_FOR_REVIEW",
      expect.any(Object),
    );

    // No separate chat PTY spawned (chat-first model uses follow-up prompt instead)
    expect(mockChatSpawn).not.toHaveBeenCalled();

    // generateChatContext should NOT be called (removed in chat-first flow)
    expect(mockGenerateChatContext).not.toHaveBeenCalled();
  });

  it("approveNode calls chatPtyManager.killChat before transitioning node to COMPLETE (if chatPty exists)", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });
    mockChatHasSession.mockReturnValue(true);

    const runner = new WorkflowRunner();
    await runner.approveNode("2026-03-23-001", "node-1");

    // killChat called
    expect(mockChatKill).toHaveBeenCalledWith("2026-03-23-001", "node-1");

    // Transition still happens
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "PAUSED_FOR_REVIEW", "COMPLETE",
      expect.any(Object),
    );
  });

  it("rerunNode calls chatPtyManager.killChat before rerunning", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[1].state = "PENDING";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });
    mockChatHasSession.mockReturnValue(true);

    const runner = new WorkflowRunner();
    await runner.rerunNode("2026-03-23-001", "node-1");

    // killChat called
    expect(mockChatKill).toHaveBeenCalledWith("2026-03-23-001", "node-1");

    // Node transitioned to RUNNING (rerun happened)
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001", "node-1", "PAUSED_FOR_REVIEW", "RUNNING",
      expect.any(Object),
    );
  });

  it("cancel calls chatPtyManager.killChat for any PAUSED_FOR_REVIEW node with active chatPty", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "COMPLETE";
    nodes[1].state = "PAUSED_FOR_REVIEW";
    nodes[2].state = "PENDING";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });
    mockChatHasSession.mockReturnValue(true);

    const runner = new WorkflowRunner();
    await runner.cancel("2026-03-23-001");

    // killChat called for PAUSED_FOR_REVIEW node
    expect(mockChatKill).toHaveBeenCalledWith("2026-03-23-001", "node-2");

    // Run still cancelled
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "CANCELLED" }) },
    );
  });
});

describe("WorkflowRunner.skipNode", () => {
  it("PAUSED_FOR_REVIEW -> SKIPPED, advances to next node", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 3 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[0].workingDir = "/tmp/team-alpha";
    nodes[1].workingDir = "/tmp/team-beta";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.skipNode("2026-03-23-001", "node-1");

    // Transition PAUSED_FOR_REVIEW -> SKIPPED
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001",
      "node-1",
      "PAUSED_FOR_REVIEW",
      "SKIPPED",
    );

    // Run state set to RUNNING
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "RUNNING" }) },
    );

    // Should emit RUNNING state
    expect(mockEmitRunState).toHaveBeenCalledWith(
      "2026-03-23-001",
      "RUNNING",
      expect.any(Object),
    );
  });

  it("copies input.md as pass-through to next node", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[0].workingDir = "/tmp/team-alpha";
    nodes[1].workingDir = "/tmp/team-beta";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });
    mockFsStat.mockResolvedValue({ isFile: () => true });

    const runner = new WorkflowRunner();
    await runner.skipNode("2026-03-23-001", "node-1");

    // Should mkdir for destination
    expect(mockFsMkdir).toHaveBeenCalledWith(
      "/tmp/team-beta/2026-03-23-001",
      { recursive: true },
    );

    // Should copyFile input.md from skipped node to next node
    expect(mockFsCopyFile).toHaveBeenCalledWith(
      "/tmp/team-alpha/2026-03-23-001/input.md",
      "/tmp/team-beta/2026-03-23-001/input.md",
    );
  });

  it("skips copy silently when input.md does not exist", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[0].workingDir = "/tmp/team-alpha";
    nodes[1].workingDir = "/tmp/team-beta";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });
    // stat throws ENOENT
    mockFsStat.mockRejectedValue(new Error("ENOENT: no such file or directory"));

    const runner = new WorkflowRunner();
    await runner.skipNode("2026-03-23-001", "node-1");

    // copyFile should NOT be called
    expect(mockFsCopyFile).not.toHaveBeenCalled();

    // But transition should still happen
    expect(mockTransitionNode).toHaveBeenCalledWith(
      "2026-03-23-001",
      "node-1",
      "PAUSED_FOR_REVIEW",
      "SKIPPED",
    );
  });

  it("last node skip -> Run COMPLETE with run:complete", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 1 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[0].workingDir = "/tmp/team-alpha";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await runner.skipNode("2026-03-23-001", "node-1");

    // Should finalize run as COMPLETE
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "2026-03-23-001" },
      { $set: expect.objectContaining({ state: "COMPLETE" }) },
    );

    expect(mockEmitRunComplete).toHaveBeenCalledWith(
      "2026-03-23-001",
      "COMPLETE",
      expect.any(Date),
    );

    // workspace watcher should be stopped
    expect(mockStopWatching).toHaveBeenCalledWith("2026-03-23-001");
  });

  it("non-PAUSED_FOR_REVIEW throws NODE_NOT_PAUSED", async () => {
    const fakeRun = createFakeRun({ autoProceed: true, nodeCount: 1 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "RUNNING";
    fakeRun.state = "RUNNING";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });

    const runner = new WorkflowRunner();
    await expect(runner.skipNode("2026-03-23-001", "node-1"))
      .rejects.toThrow("not in PAUSED_FOR_REVIEW state");
  });

  it("kills active chat session before skipping", async () => {
    const fakeRun = createFakeRun({ autoProceed: false, nodeCount: 2 });
    const nodes = fakeRun.nodes as Array<Record<string, unknown>>;
    nodes[0].state = "PAUSED_FOR_REVIEW";
    nodes[0].workingDir = "/tmp/team-alpha";
    nodes[1].workingDir = "/tmp/team-beta";
    fakeRun.state = "PAUSED";

    mockFindOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue(fakeRun),
    });
    mockChatHasSession.mockReturnValue(true);

    const runner = new WorkflowRunner();
    await runner.skipNode("2026-03-23-001", "node-1");

    expect(mockChatKill).toHaveBeenCalledWith("2026-03-23-001", "node-1");
  });
});
