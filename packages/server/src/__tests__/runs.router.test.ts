import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";

// vi.hoisted ensures this runs before hoisted vi.mock calls
const { MockServiceError, mockReadFile, mockWriteFile, mockMkdir } = vi.hoisted(() => {
  class MockServiceError extends Error {
    code: string;
    status: number;
    constructor(code: string, message: string, status: number = 400) {
      super(message);
      this.code = code;
      this.status = status;
      this.name = "ServiceError";
    }
  }
  return {
    MockServiceError,
    mockReadFile: vi.fn(),
    mockWriteFile: vi.fn().mockResolvedValue(undefined),
    mockMkdir: vi.fn().mockResolvedValue(undefined),
  };
});

// Mock fs module (promises used by runs.router.ts for file operations)
vi.mock("fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fs")>();
  return {
    ...actual,
    promises: {
      ...actual.promises,
      readFile: mockReadFile,
      writeFile: mockWriteFile,
      mkdir: mockMkdir,
    },
  };
});

// Mock utils/service-error.js (routers import ServiceError from here)
vi.mock("../utils/service-error.js", () => ({
  ServiceError: MockServiceError,
}));

// Mock RunService and ServiceError
vi.mock("../services/run-service.js", () => ({
  RunService: {
    createRun: vi.fn(),
    getRunById: vi.fn(),
    queryRuns: vi.fn(),
    deleteRun: vi.fn(),
  },
}));

// Mock workflowRunner
vi.mock("../runner/workflow-runner.js", () => ({
  workflowRunner: {
    start: vi.fn().mockResolvedValue(undefined),
    approveNode: vi.fn(),
    rerunNode: vi.fn(),
    cancel: vi.fn(),
    skipNode: vi.fn(),
  },
}));

// Mock log-service
vi.mock("../services/log-service.js", () => ({
  readLog: vi.fn(),
  truncateNodeLogs: vi.fn(),
}));

vi.mock("../services/team-service.js", () => ({
  TeamService: {
    createFromZip: vi.fn(),
    createFromGit: vi.fn(),
    createFromLocal: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    deleteById: vi.fn(),
  },
  ServiceError: MockServiceError,
}));

import { RunService } from "../services/run-service.js";
import { ServiceError } from "../services/team-service.js";
import { workflowRunner } from "../runner/workflow-runner.js";
import { readLog } from "../services/log-service.js";

const mockCreateRun = RunService.createRun as ReturnType<typeof vi.fn>;
const mockGetRunById = RunService.getRunById as ReturnType<typeof vi.fn>;
const mockQueryRuns = RunService.queryRuns as ReturnType<typeof vi.fn>;
const mockDeleteRun = RunService.deleteRun as unknown as ReturnType<typeof vi.fn>;
const mockApproveNode = workflowRunner.approveNode as ReturnType<typeof vi.fn>;
const mockRerunNode = workflowRunner.rerunNode as ReturnType<typeof vi.fn>;
const mockCancel = workflowRunner.cancel as ReturnType<typeof vi.fn>;
const mockSkipNode = workflowRunner.skipNode as ReturnType<typeof vi.fn>;
const mockReadLog = readLog as ReturnType<typeof vi.fn>;

const fakeRun = {
  _id: "run-id-1",
  runId: "2026-03-23-001",
  workflowId: "507f1f77bcf86cd799439011",
  taskName: "task-abc123",
  state: "RUNNING",
  workspaceRoot: "/tmp/data/runs/2026-03-23-001/workspace",
  nodes: [
    {
      id: "node-1",
      teamId: "team-1",
      teamSlug: "team-alpha",
      label: "Team Alpha",
      state: "PENDING",
      autoProceed: false,
      command: "claude --model sonnet",
      workingDir: "",
      timeoutSeconds: 600,
      log: {
        rawLogPath: "/tmp/data/runs/2026-03-23-001/node-1.raw.log",
        cleanLogPath: "/tmp/data/runs/2026-03-23-001/node-1.clean.log",
        exitCode: null,
        startedAt: null,
        finishedAt: null,
      },
    },
  ],
  currentNodeIndex: 0,
  startedAt: "2026-03-23T00:00:00.000Z",
  finishedAt: null,
  createdAt: "2026-03-23T00:00:00.000Z",
  workflowSnapshot: {
    name: "Test Workflow",
    description: "",
    isTemplate: false,
    nodes: [],
    edges: [],
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/v1/runs", () => {
  it("with valid { workflowId, mode: 'full-auto' } returns 201 with { run }", async () => {
    mockCreateRun.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs")
      .send({ workflowId: "507f1f77bcf86cd799439011", mode: "full-auto" });

    expect(res.status).toBe(201);
    expect(res.body.run).toBeDefined();
    expect(res.body.run.runId).toBe("2026-03-23-001");
    expect(mockCreateRun).toHaveBeenCalledWith("507f1f77bcf86cd799439011", "full-auto", undefined);
  });

  it("with valid { workflowId } (no mode) defaults to 'step-by-step', returns 201", async () => {
    mockCreateRun.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs")
      .send({ workflowId: "507f1f77bcf86cd799439011" });

    expect(res.status).toBe(201);
    expect(res.body.run).toBeDefined();
    expect(mockCreateRun).toHaveBeenCalledWith("507f1f77bcf86cd799439011", "step-by-step", undefined);
  });

  it("without workflowId returns 400 validation error", async () => {
    const app = createApp();

    const res = await request(app).post("/api/v1/runs").send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with nonexistent workflowId returns 400 WORKFLOW_NOT_FOUND", async () => {
    mockCreateRun.mockRejectedValue(
      new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 400),
    );
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs")
      .send({ workflowId: "nonexistent-id" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("WORKFLOW_NOT_FOUND");
  });

  it("when workflow already has active run, concurrent run creation succeeds with 201 (no 409 guard)", async () => {
    // Concurrent runs are allowed — createRun succeeds even when another run is active
    const secondRun = { ...fakeRun, runId: "2026-03-23-002" };
    mockCreateRun.mockResolvedValue(secondRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs")
      .send({ workflowId: "507f1f77bcf86cd799439011" });

    expect(res.status).toBe(201);
    expect(res.body.run).toBeDefined();
    expect(res.body.run.runId).toBe("2026-03-23-002");
  });
});

describe("GET /api/v1/runs/:runId", () => {
  it("with valid runId returns 200 with { run }", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/2026-03-23-001");

    expect(res.status).toBe(200);
    expect(res.body.run).toBeDefined();
    expect(res.body.run.runId).toBe("2026-03-23-001");
    expect(mockGetRunById).toHaveBeenCalledWith("2026-03-23-001");
  });

  it("with nonexistent runId returns 404 RUN_NOT_FOUND", async () => {
    mockGetRunById.mockResolvedValue(null);
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/nonexistent");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });
});

describe("POST /api/v1/runs/:runId/nodes/:nodeId/approve", () => {
  it("returns 200 with updated run on success", async () => {
    const approvedRun = { ...fakeRun, nodes: [{ ...fakeRun.nodes[0], state: "COMPLETE" }] };
    mockApproveNode.mockResolvedValue(approvedRun);
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/nodes/node-1/approve");

    expect(res.status).toBe(200);
    expect(res.body.run).toBeDefined();
    expect(mockApproveNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
  });

  it("returns 400 NODE_NOT_PAUSED when node is not in PAUSED_FOR_REVIEW", async () => {
    mockApproveNode.mockRejectedValue(
      new ServiceError("NODE_NOT_PAUSED", "Node is not in PAUSED_FOR_REVIEW state"),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/nodes/node-1/approve");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("NODE_NOT_PAUSED");
  });

  it("returns 404 RUN_NOT_FOUND when run does not exist", async () => {
    mockApproveNode.mockRejectedValue(
      new ServiceError("RUN_NOT_FOUND", "Run not found", 404),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/nonexistent/nodes/node-1/approve");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });
});

describe("POST /api/v1/runs/:runId/nodes/:nodeId/rerun", () => {
  it("returns 200 with updated run on success", async () => {
    const rerunRun = { ...fakeRun, nodes: [{ ...fakeRun.nodes[0], state: "RUNNING" }] };
    mockRerunNode.mockResolvedValue(rerunRun);
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/nodes/node-1/rerun");

    expect(res.status).toBe(200);
    expect(res.body.run).toBeDefined();
    expect(mockRerunNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
  });

  it("returns 400 INVALID_NODE_STATE when node cannot be rerun", async () => {
    mockRerunNode.mockRejectedValue(
      new ServiceError("INVALID_NODE_STATE", "Cannot rerun node in this state"),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/nodes/node-1/rerun");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("INVALID_NODE_STATE");
  });

  it("returns 404 RUN_NOT_FOUND when run does not exist", async () => {
    mockRerunNode.mockRejectedValue(
      new ServiceError("RUN_NOT_FOUND", "Run not found", 404),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/nonexistent/nodes/node-1/rerun");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });
});

describe("POST /api/v1/runs/:runId/cancel", () => {
  it("returns 200 with cancelled run on success", async () => {
    const cancelledRun = { ...fakeRun, state: "CANCELLED" };
    mockCancel.mockResolvedValue(cancelledRun);
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/cancel");

    expect(res.status).toBe(200);
    expect(res.body.run).toBeDefined();
    expect(mockCancel).toHaveBeenCalledWith("2026-03-23-001");
  });

  it("returns 400 RUN_NOT_ACTIVE when run is not active", async () => {
    mockCancel.mockRejectedValue(
      new ServiceError("RUN_NOT_ACTIVE", "Cannot cancel run in this state"),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/cancel");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("RUN_NOT_ACTIVE");
  });

  it("returns 404 RUN_NOT_FOUND when run does not exist", async () => {
    mockCancel.mockRejectedValue(
      new ServiceError("RUN_NOT_FOUND", "Run not found", 404),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/nonexistent/cancel");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });
});

describe("GET /api/v1/runs", () => {
  const fakeRunList = [
    { ...fakeRun, runId: "2026-03-23-002", state: "COMPLETE" },
    { ...fakeRun, runId: "2026-03-23-001", state: "ERROR" },
  ];

  it("with no params returns { runs, total } with default limit/offset", async () => {
    mockQueryRuns.mockResolvedValue({ runs: fakeRunList, total: 2 });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs");

    expect(res.status).toBe(200);
    expect(res.body.runs).toHaveLength(2);
    expect(res.body.total).toBe(2);
    expect(mockQueryRuns).toHaveBeenCalledWith({
      workflowId: undefined,
      state: undefined,
      limit: undefined,
      offset: undefined,
    });
  });

  it("with workflowId filter passes workflowId to queryRuns", async () => {
    mockQueryRuns.mockResolvedValue({ runs: [fakeRunList[0]], total: 1 });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?workflowId=abc123");

    expect(res.status).toBe(200);
    expect(res.body.runs).toHaveLength(1);
    expect(res.body.total).toBe(1);
    expect(mockQueryRuns).toHaveBeenCalledWith(
      expect.objectContaining({ workflowId: "abc123" }),
    );
  });

  it("with state=ERROR filter passes state to queryRuns", async () => {
    mockQueryRuns.mockResolvedValue({ runs: [fakeRunList[1]], total: 1 });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?state=ERROR");

    expect(res.status).toBe(200);
    expect(res.body.runs).toHaveLength(1);
    expect(mockQueryRuns).toHaveBeenCalledWith(
      expect.objectContaining({ state: "ERROR" }),
    );
  });

  it("with both workflowId and state filters passes both to queryRuns", async () => {
    mockQueryRuns.mockResolvedValue({ runs: [], total: 0 });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?workflowId=abc&state=COMPLETE");

    expect(res.status).toBe(200);
    expect(mockQueryRuns).toHaveBeenCalledWith(
      expect.objectContaining({ workflowId: "abc", state: "COMPLETE" }),
    );
  });

  it("with limit=5&offset=10 passes pagination params", async () => {
    mockQueryRuns.mockResolvedValue({ runs: [], total: 50 });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?limit=5&offset=10");

    expect(res.status).toBe(200);
    expect(res.body.runs).toHaveLength(0);
    expect(res.body.total).toBe(50);
    expect(mockQueryRuns).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 5, offset: 10 }),
    );
  });

  it("with offset exceeding count returns empty runs with total", async () => {
    mockQueryRuns.mockResolvedValue({ runs: [], total: 5 });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?offset=9999");

    expect(res.status).toBe(200);
    expect(res.body.runs).toHaveLength(0);
    expect(res.body.total).toBe(5);
  });

  it("with invalid state returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?state=INVALID");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with limit exceeding 100 returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?limit=500");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with negative limit returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?limit=-1");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with negative offset returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?offset=-10");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with non-numeric limit returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/runs?limit=abc");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });
});

describe("DELETE /api/v1/runs/:runId", () => {
  it("with terminal state (COMPLETE) returns 200 with { deleted: true }", async () => {
    mockDeleteRun.mockResolvedValue(undefined);
    const app = createApp();

    const res = await request(app).delete("/api/v1/runs/2026-03-23-001");

    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);
    expect(mockDeleteRun).toHaveBeenCalledWith("2026-03-23-001");
  });

  it("with non-terminal state (RUNNING) returns 400 RUN_NOT_TERMINAL", async () => {
    mockDeleteRun.mockRejectedValue(
      new MockServiceError("RUN_NOT_TERMINAL", "Cannot delete run in state RUNNING (must be COMPLETE, ERROR, or CANCELLED)", 400),
    );
    const app = createApp();

    const res = await request(app).delete("/api/v1/runs/2026-03-23-001");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("RUN_NOT_TERMINAL");
  });

  it("with nonexistent runId returns 404 RUN_NOT_FOUND", async () => {
    mockDeleteRun.mockRejectedValue(
      new MockServiceError("RUN_NOT_FOUND", "Run not found", 404),
    );
    const app = createApp();

    const res = await request(app).delete("/api/v1/runs/nonexistent");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });
});

describe("GET /api/v1/runs/:runId/nodes/:nodeId/log", () => {
  it("returns 200 with clean log content by default", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockReadLog.mockResolvedValue({
      content: "hello world",
      totalBytes: 11,
      offset: 0,
    });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/2026-03-23-001/nodes/node-1/log");

    expect(res.status).toBe(200);
    expect(res.body.content).toBe("hello world");
    expect(res.body.totalBytes).toBe(11);
    expect(res.body.offset).toBe(0);
    expect(mockReadLog).toHaveBeenCalledWith(
      "/tmp/data/runs/2026-03-23-001/node-1.clean.log",
      0,
      10000,
    );
  });

  it("returns raw log when type=raw", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockReadLog.mockResolvedValue({
      content: "raw \x1b[31mcolored\x1b[0m output",
      totalBytes: 30,
      offset: 0,
    });
    const app = createApp();

    const res = await request(app).get(
      "/api/v1/runs/2026-03-23-001/nodes/node-1/log?type=raw",
    );

    expect(res.status).toBe(200);
    expect(res.body.content).toContain("raw");
    expect(mockReadLog).toHaveBeenCalledWith(
      "/tmp/data/runs/2026-03-23-001/node-1.raw.log",
      0,
      10000,
    );
  });

  it("passes offset and limit query params to readLog", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockReadLog.mockResolvedValue({
      content: "partial",
      totalBytes: 5000,
      offset: 100,
    });
    const app = createApp();

    const res = await request(app).get(
      "/api/v1/runs/2026-03-23-001/nodes/node-1/log?offset=100&limit=500",
    );

    expect(res.status).toBe(200);
    expect(mockReadLog).toHaveBeenCalledWith(
      "/tmp/data/runs/2026-03-23-001/node-1.clean.log",
      100,
      500,
    );
  });

  it("returns empty content when node has not been executed yet", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockReadLog.mockResolvedValue({
      content: "",
      totalBytes: 0,
      offset: 0,
    });
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/2026-03-23-001/nodes/node-1/log");

    expect(res.status).toBe(200);
    expect(res.body.content).toBe("");
    expect(res.body.totalBytes).toBe(0);
  });

  it("returns 404 when run does not exist", async () => {
    mockGetRunById.mockResolvedValue(null);
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/nonexistent/nodes/node-1/log");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });

  it("returns 404 when node does not exist in run", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app).get(
      "/api/v1/runs/2026-03-23-001/nodes/nonexistent-node/log",
    );

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NODE_NOT_FOUND");
  });
});

// Helper: fakeRun with workingDir set on node-1
const fakeRunWithWorkingDir = {
  ...fakeRun,
  nodes: [
    {
      ...fakeRun.nodes[0],
      workingDir: "/tmp/team-alpha",
      state: "PAUSED_FOR_REVIEW",
    },
  ],
};

describe("GET /api/v1/runs/:runId/nodes/:nodeId/output", () => {
  it("returns { content: string } when output.md exists", async () => {
    mockGetRunById.mockResolvedValue(fakeRunWithWorkingDir);
    mockReadFile.mockResolvedValue("# Output content\nHello world");
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/2026-03-23-001/nodes/node-1/output");

    expect(res.status).toBe(200);
    expect(res.body.content).toBe("# Output content\nHello world");
  });

  it("returns { content: null } when output.md does not exist", async () => {
    mockGetRunById.mockResolvedValue(fakeRunWithWorkingDir);
    mockReadFile.mockRejectedValue(new Error("ENOENT: no such file or directory"));
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/2026-03-23-001/nodes/node-1/output");

    expect(res.status).toBe(200);
    expect(res.body.content).toBeNull();
  });

  it("returns 404 for unknown run", async () => {
    mockGetRunById.mockResolvedValue(null);
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/nonexistent/nodes/node-1/output");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });

  it("returns 404 for unknown node", async () => {
    mockGetRunById.mockResolvedValue(fakeRunWithWorkingDir);
    const app = createApp();

    const res = await request(app).get("/api/v1/runs/2026-03-23-001/nodes/nonexistent-node/output");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NODE_NOT_FOUND");
  });
});

describe("PUT /api/v1/runs/:runId/nodes/:nodeId/output", () => {
  it("writes content and returns { written: true }", async () => {
    mockGetRunById.mockResolvedValue(fakeRunWithWorkingDir);
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/runs/2026-03-23-001/nodes/node-1/output")
      .send({ content: "Updated output content" });

    expect(res.status).toBe(200);
    expect(res.body.written).toBe(true);
    expect(mockMkdir).toHaveBeenCalled();
    expect(mockWriteFile).toHaveBeenCalledWith(
      expect.stringContaining("output.md"),
      "Updated output content",
      "utf-8",
    );
  });

  it("returns 409 when node not PAUSED_FOR_REVIEW", async () => {
    const runWithRunningNode = {
      ...fakeRun,
      nodes: [{ ...fakeRun.nodes[0], workingDir: "/tmp/team-alpha", state: "RUNNING" }],
    };
    mockGetRunById.mockResolvedValue(runWithRunningNode);
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/runs/2026-03-23-001/nodes/node-1/output")
      .send({ content: "Updated output" });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("NODE_NOT_PAUSED");
  });

  it("validates content is a non-empty string", async () => {
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/runs/2026-03-23-001/nodes/node-1/output")
      .send({ content: "" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when run does not exist", async () => {
    mockGetRunById.mockResolvedValue(null);
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/runs/nonexistent/nodes/node-1/output")
      .send({ content: "Hello" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });
});

describe("POST /api/v1/runs/:runId/nodes/:nodeId/skip", () => {
  it("returns updated run on success", async () => {
    const skippedRun = { ...fakeRun, nodes: [{ ...fakeRun.nodes[0], state: "SKIPPED" }] };
    mockSkipNode.mockResolvedValue(skippedRun);
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/nodes/node-1/skip");

    expect(res.status).toBe(200);
    expect(res.body.run).toBeDefined();
    expect(mockSkipNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
  });

  it("returns 400 when node not paused (ServiceError)", async () => {
    mockSkipNode.mockRejectedValue(
      new MockServiceError("NODE_NOT_PAUSED", "Node is not in PAUSED_FOR_REVIEW state"),
    );
    const app = createApp();

    const res = await request(app).post("/api/v1/runs/2026-03-23-001/nodes/node-1/skip");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("NODE_NOT_PAUSED");
  });
});
