import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import os from "os";
import { createApp } from "../app.js";

let tmpDir: string;
let workspaceRoot: string;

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
    approveNode: vi.fn(),
    rerunNode: vi.fn(),
    cancel: vi.fn(),
  },
}));

// Mock log-service
vi.mock("../services/log-service.js", () => ({
  readLog: vi.fn(),
  truncateNodeLogs: vi.fn(),
}));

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

// Mock ServiceError for team-service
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

const mockGetRunById = RunService.getRunById as ReturnType<typeof vi.fn>;

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "workspace-router-test-"));
  workspaceRoot = path.join(tmpDir, "workspace");
  await fsp.mkdir(workspaceRoot, { recursive: true });
  vi.clearAllMocks();
});

afterEach(async () => {
  await fsp.rm(tmpDir, { recursive: true, force: true });
});

function fakeRun(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    _id: "run-id-1",
    runId: "2026-03-23-001",
    workflowId: "507f1f77bcf86cd799439011",
    state: "RUNNING",
    workspaceRoot,
    nodes: [],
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
    ...overrides,
  };
}

describe("GET /api/v1/runs/:runId/workspace", () => {
  it("returns 200 with tree for valid runId", async () => {
    // Create test files
    await fsp.mkdir(path.join(workspaceRoot, "subdir"), { recursive: true });
    await fsp.writeFile(path.join(workspaceRoot, "report.md"), "# Report");
    await fsp.writeFile(path.join(workspaceRoot, "subdir", "code.ts"), "const x = 1;");

    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app).get("/api/v1/runs/2026-03-23-001/workspace");

    expect(res.status).toBe(200);
    expect(res.body.tree).toBeDefined();
    expect(Array.isArray(res.body.tree)).toBe(true);
    expect(res.body.tree.length).toBe(2); // subdir + report.md
  });

  it("returns 404 RUN_NOT_FOUND for nonexistent runId", async () => {
    mockGetRunById.mockResolvedValue(null);

    const app = createApp();
    const res = await request(app).get("/api/v1/runs/nonexistent/workspace");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });

  it("returns 200 with empty tree for empty workspace", async () => {
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app).get("/api/v1/runs/2026-03-23-001/workspace");

    expect(res.status).toBe(200);
    expect(res.body.tree).toEqual([]);
  });

  it("returns 200 with empty tree when workspace directory does not exist", async () => {
    // Point to a nonexistent workspace
    mockGetRunById.mockResolvedValue(
      fakeRun({ workspaceRoot: path.join(tmpDir, "does-not-exist") }),
    );

    const app = createApp();
    const res = await request(app).get("/api/v1/runs/2026-03-23-001/workspace");

    expect(res.status).toBe(200);
    expect(res.body.tree).toEqual([]);
  });
});

describe("GET /api/v1/runs/:runId/workspace/file", () => {
  it("returns 200 with utf8 content for text file", async () => {
    const content = "# Report\n\nHello world";
    await fsp.writeFile(path.join(workspaceRoot, "report.md"), content);
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/runs/2026-03-23-001/workspace/file")
      .query({ path: "report.md" });

    expect(res.status).toBe(200);
    expect(res.body.path).toBe("report.md");
    expect(res.body.mimeType).toBe("text/markdown");
    expect(res.body.encoding).toBe("utf8");
    expect(res.body.content).toBe(content);
    expect(res.body.size).toBeGreaterThan(0);
  });

  it("returns 200 with base64 content for binary file", async () => {
    const binaryContent = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    await fsp.writeFile(path.join(workspaceRoot, "image.png"), binaryContent);
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/runs/2026-03-23-001/workspace/file")
      .query({ path: "image.png" });

    expect(res.status).toBe(200);
    expect(res.body.mimeType).toBe("image/png");
    expect(res.body.encoding).toBe("base64");
    expect(res.body.content).toBe(binaryContent.toString("base64"));
  });

  it("returns 400 VALIDATION_ERROR when path param is missing", async () => {
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app).get("/api/v1/runs/2026-03-23-001/workspace/file");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("returns 400 PATH_TRAVERSAL_DETECTED for ../../etc/passwd", async () => {
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/runs/2026-03-23-001/workspace/file")
      .query({ path: "../../etc/passwd" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("PATH_TRAVERSAL_DETECTED");
  });

  it("returns 404 FILE_NOT_FOUND for nonexistent file", async () => {
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/runs/2026-03-23-001/workspace/file")
      .query({ path: "nonexistent.txt" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("FILE_NOT_FOUND");
  });

  it("returns 404 RUN_NOT_FOUND for nonexistent run", async () => {
    mockGetRunById.mockResolvedValue(null);

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/runs/nonexistent/workspace/file")
      .query({ path: "file.txt" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RUN_NOT_FOUND");
  });

  it("returns file from subdirectory", async () => {
    await fsp.mkdir(path.join(workspaceRoot, "subdir"), { recursive: true });
    await fsp.writeFile(path.join(workspaceRoot, "subdir", "code.ts"), "const x = 1;");
    mockGetRunById.mockResolvedValue(fakeRun());

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/runs/2026-03-23-001/workspace/file")
      .query({ path: "subdir/code.ts" });

    expect(res.status).toBe(200);
    expect(res.body.mimeType).toBe("text/typescript");
    expect(res.body.content).toBe("const x = 1;");
  });
});
