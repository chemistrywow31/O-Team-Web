import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/api-client", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  ApiError: class ApiError extends Error {
    constructor(
      public code: string,
      message: string,
      public status: number,
      public details?: unknown
    ) {
      super(message);
      this.name = "ApiError";
    }
  },
}));

import { apiGet, apiPost, apiPut } from "../lib/api-client";
import { createRun, fetchRun, fetchNodeOutput, updateNodeOutput, skipNode } from "../lib/runs-api";
import type { Run } from "@o-team/shared";

const mockApiGet = vi.mocked(apiGet);
const mockApiPost = vi.mocked(apiPost);
const mockApiPut = vi.mocked(apiPut);

const mockRun: Run = {
  _id: "run-abc123",
  runId: "2026-03-23-001",
  workflowId: "wf-def456",
  workflowSnapshot: {
    _id: "wf-def456",
    name: "Test Workflow",
    description: "A test workflow",
    slug: "test-workflow",
    isTemplate: false,
    nodes: [],
    edges: [],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  },
  taskName: "task-abc123",
  state: "PENDING",
  workspaceRoot: "/data/runs/2026-03-23-001/workspace",
  nodes: [],
  currentNodeIndex: 0,
  startedAt: null,
  finishedAt: null,
  createdAt: new Date("2026-03-23"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createRun", () => {
  it("calls POST /runs with workflowId and mode, returns Run", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    const result = await createRun("wf-def456", "full-auto");

    expect(mockApiPost).toHaveBeenCalledWith("/runs", {
      workflowId: "wf-def456",
      mode: "full-auto",
    });
    expect(result).toEqual(mockRun);
  });

  it("defaults mode to 'step-by-step' when not provided", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    await createRun("wf-def456");

    expect(mockApiPost).toHaveBeenCalledWith("/runs", {
      workflowId: "wf-def456",
      mode: "step-by-step",
    });
  });

  it("includes taskName in POST body when provided", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    await createRun("wf-def456", "full-auto", "fix-login-bug");

    expect(mockApiPost).toHaveBeenCalledWith("/runs", {
      workflowId: "wf-def456",
      mode: "full-auto",
      taskName: "fix-login-bug",
    });
  });

  it("omits taskName from POST body when not provided", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    await createRun("wf-def456", "step-by-step");

    expect(mockApiPost).toHaveBeenCalledWith("/runs", {
      workflowId: "wf-def456",
      mode: "step-by-step",
    });
  });
});

describe("fetchRun", () => {
  it("calls GET /runs/{runId} and returns Run", async () => {
    mockApiGet.mockResolvedValue({ run: mockRun });

    const result = await fetchRun("2026-03-23-001");

    expect(mockApiGet).toHaveBeenCalledWith("/runs/2026-03-23-001");
    expect(result).toEqual(mockRun);
  });
});

import { approveNode, rerunNode, cancelRun, fetchNodeLog } from "../lib/runs-api";

describe("approveNode", () => {
  it("calls POST /runs/:runId/nodes/:nodeId/approve and returns Run", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    const result = await approveNode("2026-03-23-001", "node-1");

    expect(mockApiPost).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/approve",
      {},
    );
    expect(result).toEqual(mockRun);
  });
});

describe("rerunNode", () => {
  it("calls POST /runs/:runId/nodes/:nodeId/rerun and returns Run", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    const result = await rerunNode("2026-03-23-001", "node-1");

    expect(mockApiPost).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/rerun",
      {},
    );
    expect(result).toEqual(mockRun);
  });
});

describe("cancelRun", () => {
  it("calls POST /runs/:runId/cancel and returns Run", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    const result = await cancelRun("2026-03-23-001");

    expect(mockApiPost).toHaveBeenCalledWith("/runs/2026-03-23-001/cancel", {});
    expect(result).toEqual(mockRun);
  });
});

describe("fetchNodeLog", () => {
  it("calls GET /runs/:runId/nodes/:nodeId/log with default params", async () => {
    mockApiGet.mockResolvedValue({ content: "log data", totalBytes: 8, offset: 0 });

    const result = await fetchNodeLog("2026-03-23-001", "node-1");

    expect(mockApiGet).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/log?type=clean&offset=0&limit=10000",
    );
    expect(result.content).toBe("log data");
    expect(result.totalBytes).toBe(8);
  });

  it("passes type=raw, offset, and limit when provided", async () => {
    mockApiGet.mockResolvedValue({ content: "raw data", totalBytes: 100, offset: 50 });

    await fetchNodeLog("2026-03-23-001", "node-1", "raw", 50, 500);

    expect(mockApiGet).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/log?type=raw&offset=50&limit=500",
    );
  });
});

describe("fetchNodeOutput", () => {
  it("calls GET /runs/:runId/nodes/:nodeId/output and returns content", async () => {
    mockApiGet.mockResolvedValue({ content: "hello" });

    const result = await fetchNodeOutput("2026-03-23-001", "node-1");

    expect(mockApiGet).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/output",
    );
    expect(result).toBe("hello");
  });

  it("returns null when content is null", async () => {
    mockApiGet.mockResolvedValue({ content: null });

    const result = await fetchNodeOutput("2026-03-23-001", "node-1");

    expect(result).toBeNull();
  });
});

describe("updateNodeOutput", () => {
  it("calls PUT /runs/:runId/nodes/:nodeId/output with content body", async () => {
    mockApiPut.mockResolvedValue({ written: true, path: "/tmp/output.md" });

    const result = await updateNodeOutput("2026-03-23-001", "node-1", "edited content");

    expect(mockApiPut).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/output",
      { content: "edited content" },
    );
    expect(result.written).toBe(true);
    expect(result.path).toBe("/tmp/output.md");
  });
});

describe("skipNode", () => {
  it("calls POST /runs/:runId/nodes/:nodeId/skip and returns Run", async () => {
    mockApiPost.mockResolvedValue({ run: mockRun });

    const result = await skipNode("2026-03-23-001", "node-1");

    expect(mockApiPost).toHaveBeenCalledWith(
      "/runs/2026-03-23-001/nodes/node-1/skip",
      {},
    );
    expect(result).toEqual(mockRun);
  });
});
