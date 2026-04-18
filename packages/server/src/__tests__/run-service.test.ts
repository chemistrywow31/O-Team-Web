import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/run.model.js", () => ({
  RunModel: {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    updateMany: vi.fn().mockResolvedValue({ modifiedCount: 0 }),
  },
}));

vi.mock("../models/workflow.model.js", () => ({
  WorkflowModel: {
    findById: vi.fn(),
  },
}));

vi.mock("../models/team.model.js", () => ({
  TeamModel: {
    find: vi.fn(),
  },
}));

vi.mock("../config.js", () => ({
  config: {
    dataRoot: "/tmp/test-data",
    nodeDefaultTimeoutSec: 1800,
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

vi.mock("fs/promises", () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
}));

import { RunModel } from "../models/run.model.js";
import { WorkflowModel } from "../models/workflow.model.js";
import { TeamModel } from "../models/team.model.js";
import { RunService } from "../services/run-service.js";
import { ServiceError } from "../services/team-service.js";
import { mkdir } from "fs/promises";

const mockCreate = RunModel.create as ReturnType<typeof vi.fn>;
const mockRunFind = RunModel.find as ReturnType<typeof vi.fn>;
const mockRunFindOne = RunModel.findOne as ReturnType<typeof vi.fn>;
const mockWorkflowFindById = WorkflowModel.findById as ReturnType<typeof vi.fn>;
const mockTeamFind = TeamModel.find as ReturnType<typeof vi.fn>;
const mockMkdir = mkdir as ReturnType<typeof vi.fn>;

const fakeWorkflow = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [
    {
      id: "node-1",
      teamId: "team-1",
      teamSlug: "team-alpha",
      label: "Team Alpha",
      position: { x: 0, y: 0 },
      config: {
        command: "claude --model sonnet",
        workingDir: "",
        readPaths: [],
        writePaths: [],
        autoProceed: true,
        timeoutSeconds: 600,
        envOverrides: {},
      },
    },
  ],
  edges: [] as { id: string; source: string; target: string }[],
  createdAt: new Date("2024-01-15"),
  updatedAt: new Date("2024-01-15"),
};

const fakeWorkflowMultiNode = {
  ...fakeWorkflow,
  nodes: [
    {
      id: "node-a",
      teamId: "team-1",
      teamSlug: "team-alpha",
      label: "Alpha",
      position: { x: 0, y: 0 },
      config: {
        command: "run-alpha",
        workingDir: "",
        readPaths: [],
        writePaths: [],
        autoProceed: true,
        timeoutSeconds: 300,
        envOverrides: {},
      },
    },
    {
      id: "node-b",
      teamId: "team-2",
      teamSlug: "team-beta",
      label: "Beta",
      position: { x: 200, y: 0 },
      config: {
        command: "run-beta",
        workingDir: "/sub",
        readPaths: [],
        writePaths: [],
        autoProceed: false,
        timeoutSeconds: 600,
        envOverrides: {},
      },
    },
    {
      id: "node-c",
      teamId: "team-3",
      teamSlug: "team-gamma",
      label: "Gamma",
      position: { x: 400, y: 0 },
      config: {
        command: "run-gamma",
        workingDir: "",
        readPaths: [],
        writePaths: [],
        autoProceed: true,
        timeoutSeconds: 900,
        envOverrides: {},
      },
    },
  ],
  edges: [
    { id: "e1", source: "node-a", target: "node-b" },
    { id: "e2", source: "node-b", target: "node-c" },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  // Default mock for TeamModel.find — returns empty array (no team fsPath overrides)
  mockTeamFind.mockReturnValue({
    lean: vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([]),
    }),
  });
});

describe("RunService.generateRunId", () => {
  it("returns YYYY-MM-DD-001 when no runs exist today", async () => {
    mockRunFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    });

    const runId = await RunService.generateRunId();

    // Should match YYYY-MM-DD-001 format
    const today = new Date().toISOString().slice(0, 10);
    expect(runId).toBe(`${today}-001`);
  });

  it("returns YYYY-MM-DD-004 when 3 runs already exist today", async () => {
    const today = new Date().toISOString().slice(0, 10);
    mockRunFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue([{ runId: `${today}-003` }]),
          }),
        }),
      }),
    });

    const runId = await RunService.generateRunId();

    expect(runId).toBe(`${today}-004`);
  });
});

describe("RunService.createRun", () => {
  function setupWorkflowFound(workflow = fakeWorkflow): void {
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(workflow),
      }),
    });
  }

  function setupNoActiveRun(): void {
    // Mock stale run detection: RunModel.find returns empty array (no stale runs to cancel)
    // This is called BEFORE setupGenerateRunId, so we use mockReturnValueOnce
    mockRunFind.mockReturnValueOnce({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      }),
    });
  }

  function setupGenerateRunId(runId: string): void {
    mockRunFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    });
    // Override if a specific runId is needed, we just need the mock to work
  }

  it("succeeds with valid workflowId, returns Run with state RUNNING and runId in YYYY-MM-DD-NNN format", async () => {
    setupWorkflowFound();
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const today = new Date().toISOString().slice(0, 10);
    const expectedRunId = `${today}-001`;
    const fakeRun = {
      _id: "run-id-1",
      runId: expectedRunId,
      workflowId: fakeWorkflow._id,
      state: "RUNNING",
      nodes: [],
      toObject: vi.fn(),
    };
    fakeRun.toObject.mockReturnValue(fakeRun);

    mockCreate.mockResolvedValue(fakeRun);

    const result = await RunService.createRun(fakeWorkflow._id, "step-by-step");

    expect(result.state).toBe("RUNNING");
    expect(result.runId).toMatch(/^\d{4}-\d{2}-\d{2}-001$/);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        state: "RUNNING",
        workflowId: fakeWorkflow._id,
      }),
    );
  });

  it("creates workspace directory at DATA_ROOT/runs/{runId}/workspace/", async () => {
    setupWorkflowFound();
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    Object.assign(fakeRun, { runId: "2026-03-23-001", state: "RUNNING" });
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflow._id, "step-by-step");

    // workspace dir creation
    expect(mockMkdir).toHaveBeenCalledWith(
      expect.stringContaining("workspace"),
      { recursive: true },
    );
  });

  it("snapshots workflow with frozen nodes and edges in workflowSnapshot", async () => {
    setupWorkflowFound();
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflow._id, "step-by-step");

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        workflowSnapshot: expect.objectContaining({
          name: fakeWorkflow.name,
          nodes: fakeWorkflow.nodes,
          edges: fakeWorkflow.edges,
        }),
      }),
    );
  });

  it("builds RunNode array from topological sort of edges, each with autoProceed, command, workingDir, timeoutSeconds from NodeConfig", async () => {
    setupWorkflowFound(fakeWorkflowMultiNode);
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflowMultiNode._id, "step-by-step");

    const createArg = mockCreate.mock.calls[0][0];
    const nodes = createArg.nodes;

    // Should be topologically sorted: node-a -> node-b -> node-c
    expect(nodes).toHaveLength(3);
    expect(nodes[0].id).toBe("node-a");
    expect(nodes[1].id).toBe("node-b");
    expect(nodes[2].id).toBe("node-c");

    // Each should have execution fields
    expect(nodes[0].command).toBe("run-alpha");
    expect(nodes[0].timeoutSeconds).toBe(300);
    expect(nodes[1].command).toBe("run-beta");
    expect(nodes[1].workingDir).toBe("/sub");
    expect(nodes[1].timeoutSeconds).toBe(600);
    expect(nodes[2].command).toBe("run-gamma");
    expect(nodes[2].timeoutSeconds).toBe(900);
  });

  it("first node state is PENDING (runner starts it separately), rest are PENDING", async () => {
    setupWorkflowFound(fakeWorkflowMultiNode);
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflowMultiNode._id, "step-by-step");

    const createArg = mockCreate.mock.calls[0][0];
    const nodes = createArg.nodes;

    expect(nodes[0].state).toBe("PENDING");
    expect(nodes[1].state).toBe("PENDING");
    expect(nodes[2].state).toBe("PENDING");
  });

  it("with mode 'full-auto' sets all nodes autoProceed=true", async () => {
    setupWorkflowFound(fakeWorkflowMultiNode);
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflowMultiNode._id, "full-auto");

    const createArg = mockCreate.mock.calls[0][0];
    const nodes = createArg.nodes;

    expect(nodes[0].autoProceed).toBe(true);
    expect(nodes[1].autoProceed).toBe(true);
    expect(nodes[2].autoProceed).toBe(true);
  });

  it("with mode 'step-by-step' sets all nodes autoProceed=false", async () => {
    setupWorkflowFound(fakeWorkflowMultiNode);
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflowMultiNode._id, "step-by-step");

    const createArg = mockCreate.mock.calls[0][0];
    const nodes = createArg.nodes;

    expect(nodes[0].autoProceed).toBe(false);
    expect(nodes[1].autoProceed).toBe(false);
    expect(nodes[2].autoProceed).toBe(false);
  });

  it("throws WORKFLOW_NOT_FOUND (400) when workflowId does not exist", async () => {
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(RunService.createRun("nonexistent", "step-by-step")).rejects.toThrow(
      ServiceError,
    );

    try {
      await RunService.createRun("nonexistent", "step-by-step");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_NOT_FOUND");
      expect(err.status).toBe(400);
    }
  });

  it("auto-cancels stale active runs instead of throwing 409", async () => {
    setupWorkflowFound();

    // First find call: stale run detection → returns one stale run
    mockRunFind.mockReturnValueOnce({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([{ runId: "stale-run", state: "RUNNING" }]),
      }),
    });
    // Second find call: generateRunId → needs .sort().limit() chain
    setupGenerateRunId("2026-03-23-002");

    const mockUpdateMany = RunModel.updateMany as ReturnType<typeof vi.fn>;

    await RunService.createRun(fakeWorkflow._id, "step-by-step");

    // Verify updateMany was called to cancel stale runs
    expect(mockUpdateMany).toHaveBeenCalledWith(
      { workflowId: fakeWorkflow._id, state: { $in: ["RUNNING", "PAUSED"] } },
      { $set: { state: "CANCELLED", finishedAt: expect.any(Date) } },
    );
  });

  it("RunNode log paths set to DATA_ROOT/runs/{runId}/{nodeId}.raw.log and .clean.log", async () => {
    setupWorkflowFound();
    setupNoActiveRun();
    setupGenerateRunId("2026-03-23-001");

    const fakeRun = { toObject: vi.fn().mockReturnThis() };
    mockCreate.mockResolvedValue(fakeRun);

    await RunService.createRun(fakeWorkflow._id, "step-by-step");

    const createArg = mockCreate.mock.calls[0][0];
    const node = createArg.nodes[0];

    expect(node.log.rawLogPath).toMatch(/runs\/.*\/node-1\.raw\.log$/);
    expect(node.log.cleanLogPath).toMatch(/runs\/.*\/node-1\.clean\.log$/);
    expect(node.log.exitCode).toBeNull();
    expect(node.log.startedAt).toBeNull();
    expect(node.log.finishedAt).toBeNull();
  });
});

describe("RunService.getRunById", () => {
  it("returns Run when exists", async () => {
    const fakeRun = { _id: "run-1", runId: "2026-03-23-001", state: "RUNNING" };
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeRun),
      }),
    });

    const result = await RunService.getRunById("2026-03-23-001");

    expect(result).toEqual(fakeRun);
    expect(mockRunFindOne).toHaveBeenCalledWith({ runId: "2026-03-23-001" });
  });

  it("returns null when not found", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    const result = await RunService.getRunById("nonexistent");

    expect(result).toBeNull();
  });
});
