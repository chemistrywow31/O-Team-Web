import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";

// vi.hoisted ensures this runs before hoisted vi.mock calls
const { MockServiceError } = vi.hoisted(() => {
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
  return { MockServiceError };
});

// Mock utils/service-error.js (routers import ServiceError from here)
vi.mock("../utils/service-error.js", () => ({
  ServiceError: MockServiceError,
}));

// Mock RunService
vi.mock("../services/run-service.js", () => ({
  RunService: {
    createRun: vi.fn(),
    getRunById: vi.fn(),
  },
}));

// Mock workflowRunner
vi.mock("../runner/workflow-runner.js", () => ({
  workflowRunner: {
    start: vi.fn().mockResolvedValue(undefined),
    approveNode: vi.fn().mockResolvedValue({}),
    rerunNode: vi.fn(),
    cancel: vi.fn(),
    followUpPrompt: vi.fn().mockResolvedValue(undefined),
  },
}));

// Mock chatPtyManager
vi.mock("../runner/chat-pty-manager.js", () => ({
  chatPtyManager: {
    hasSession: vi.fn(),
    killChat: vi.fn().mockResolvedValue(undefined),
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
import { chatPtyManager } from "../runner/chat-pty-manager.js";

const mockGetRunById = RunService.getRunById as ReturnType<typeof vi.fn>;
const mockApproveNode = workflowRunner.approveNode as ReturnType<typeof vi.fn>;
const mockFollowUpPrompt = workflowRunner.followUpPrompt as ReturnType<typeof vi.fn>;
const mockHasSession = chatPtyManager.hasSession as ReturnType<typeof vi.fn>;
const mockKillChat = chatPtyManager.killChat as ReturnType<typeof vi.fn>;

const fakeRun = {
  _id: "run-id-1",
  runId: "2026-03-23-001",
  workflowId: "507f1f77bcf86cd799439011",
  state: "PAUSED",
  workspaceRoot: "/tmp/data/runs/2026-03-23-001/workspace",
  nodes: [
    {
      id: "node-1",
      teamId: "team-1",
      teamSlug: "team-alpha",
      label: "Team Alpha",
      state: "PAUSED_FOR_REVIEW",
      autoProceed: false,
      command: "claude --model sonnet",
      workingDir: "",
      timeoutSeconds: 600,
      log: {
        rawLogPath: "/tmp/data/runs/2026-03-23-001/node-1.raw.log",
        cleanLogPath: "/tmp/data/runs/2026-03-23-001/node-1.clean.log",
        exitCode: 0,
        startedAt: "2026-03-23T00:00:00.000Z",
        finishedAt: "2026-03-23T00:01:00.000Z",
      },
    },
    {
      id: "node-2",
      teamId: "team-2",
      teamSlug: "team-beta",
      label: "Team Beta",
      state: "PENDING",
      autoProceed: false,
      command: "claude --model sonnet",
      workingDir: "",
      timeoutSeconds: 600,
      log: {
        rawLogPath: "/tmp/data/runs/2026-03-23-001/node-2.raw.log",
        cleanLogPath: "/tmp/data/runs/2026-03-23-001/node-2.clean.log",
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

describe("POST /api/v1/runs/:runId/nodes/:nodeId/chat", () => {
  it("with valid message returns 200 { sent: true }", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "Hello, can you explain this?" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sent: true });
    expect(mockFollowUpPrompt).toHaveBeenCalledWith(
      "2026-03-23-001",
      "node-1",
      "Hello, can you explain this?",
    );
  });

  it("with message '/approve' triggers workflowRunner.approveNode, returns 200 { sent: true }", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockApproveNode.mockResolvedValue({});
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "/approve" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sent: true });
    expect(mockApproveNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
    expect(mockFollowUpPrompt).not.toHaveBeenCalled();
  });

  it("with message '  /approve  ' (whitespace) triggers approve after trim", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockApproveNode.mockResolvedValue({});
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "  /approve  " });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sent: true });
    expect(mockApproveNode).toHaveBeenCalledWith("2026-03-23-001", "node-1");
    expect(mockFollowUpPrompt).not.toHaveBeenCalled();
  });

  it("with message '/Approve' (capital A) writes to chatPty as normal message (case-sensitive)", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "/Approve" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sent: true });
    // Should be sent as normal message, not approve
    expect(mockFollowUpPrompt).toHaveBeenCalledWith("2026-03-23-001", "node-1", "/Approve");
    expect(mockApproveNode).not.toHaveBeenCalled();
  });

  it("with empty message returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with message > 10000 chars returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();
    const longMessage = "a".repeat(10001);

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: longMessage });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with missing message field returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("when node not PAUSED_FOR_REVIEW returns 400 NODE_NOT_PAUSED", async () => {
    const runWithRunningNode = {
      ...fakeRun,
      state: "RUNNING",
      nodes: [
        { ...fakeRun.nodes[0], state: "RUNNING" },
        fakeRun.nodes[1],
      ],
    };
    mockGetRunById.mockResolvedValue(runWithRunningNode);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "hello" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("NODE_NOT_PAUSED");
  });

  it("when chatPty not active returns 400 CHAT_NOT_ACTIVE", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockFollowUpPrompt.mockImplementation(() => {
      throw new ServiceError("CHAT_NOT_ACTIVE", "No active chat session for this node", 400);
    });
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/chat")
      .send({ message: "hello" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("CHAT_NOT_ACTIVE");
  });

  it("with non-existent runId returns 404 RUN_NOT_FOUND", async () => {
    mockGetRunById.mockResolvedValue(null);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/nonexistent/nodes/node-1/chat")
      .send({ message: "hello" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });

  it("with non-existent nodeId returns 404 NODE_NOT_FOUND", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/nonexistent/chat")
      .send({ message: "hello" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NODE_NOT_FOUND");
  });
});

describe("POST /api/v1/runs/:runId/nodes/:nodeId/cancel-prompt", () => {
  it("when session exists returns 200 { cancelled: true } and kills session", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockHasSession.mockReturnValue(true);
    mockKillChat.mockResolvedValue(undefined);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/cancel-prompt")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ cancelled: true });
    expect(mockKillChat).toHaveBeenCalledWith("2026-03-23-001", "node-1");
  });

  it("when no session exists returns 200 { cancelled: false } (no-op)", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    mockHasSession.mockReturnValue(false);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/cancel-prompt")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ cancelled: false });
    expect(mockKillChat).not.toHaveBeenCalled();
  });

  it("when node is not PAUSED_FOR_REVIEW returns 400 NODE_NOT_PAUSED", async () => {
    const runWithRunningNode = {
      ...fakeRun,
      nodes: [{ ...fakeRun.nodes[0], state: "RUNNING" }, fakeRun.nodes[1]],
    };
    mockGetRunById.mockResolvedValue(runWithRunningNode);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/node-1/cancel-prompt")
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("NODE_NOT_PAUSED");
  });

  it("when run not found returns 404 RUN_NOT_FOUND", async () => {
    mockGetRunById.mockResolvedValue(null);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/nonexistent/nodes/node-1/cancel-prompt")
      .send({});

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });

  it("when node not found returns 404 NODE_NOT_FOUND", async () => {
    mockGetRunById.mockResolvedValue(fakeRun);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/runs/2026-03-23-001/nodes/nonexistent/cancel-prompt")
      .send({});

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NODE_NOT_FOUND");
  });
});
