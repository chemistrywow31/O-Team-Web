import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import os from "os";
import { createApp } from "../app.js";

let tmpDir: string;
let teamDir: string;
let dataRootDir: string;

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

// Mock utils/service-error.js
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

// Mock TeamModel used in files router for path security
vi.mock("../models/team.model.js", () => ({
  TeamModel: {
    find: vi.fn().mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      }),
    }),
  },
}));

// Mock config
vi.mock("../config.js", () => ({
  config: {
    dataRoot: "",  // will be replaced per test via teamDir
    port: 3000,
    bindHost: "127.0.0.1",
    mongodbUri: "mongodb://127.0.0.1:27018/oteam-test",
    logLevel: "error",
    uploadMaxMb: 100,
    nodeDefaultTimeoutSec: 1800,
  },
}));

import { TeamModel } from "../models/team.model.js";
import { config } from "../config.js";

const mockTeamModelFind = TeamModel.find as ReturnType<typeof vi.fn>;

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "files-router-test-"));
  teamDir = path.join(tmpDir, "team-dir");
  dataRootDir = path.join(tmpDir, "data-root");
  await fsp.mkdir(teamDir, { recursive: true });
  await fsp.mkdir(dataRootDir, { recursive: true });

  // Default: no teams registered, dataRoot points to dataRootDir
  (config as { dataRoot: string }).dataRoot = dataRootDir;
  mockTeamModelFind.mockReturnValue({
    lean: vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([]),
    }),
  });

  vi.clearAllMocks();

  // Re-set after clearAllMocks
  (config as { dataRoot: string }).dataRoot = dataRootDir;
  mockTeamModelFind.mockReturnValue({
    lean: vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([{ fsPath: teamDir }]),
    }),
  });
});

afterEach(async () => {
  await fsp.rm(tmpDir, { recursive: true, force: true });
});

describe("GET /api/v1/files/tree", () => {
  it("returns 200 with file tree for allowed team directory", async () => {
    await fsp.writeFile(path.join(teamDir, "CLAUDE.md"), "# Team");
    await fsp.mkdir(path.join(teamDir, "agents"), { recursive: true });
    await fsp.writeFile(path.join(teamDir, "agents", "worker.md"), "# Worker");

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/tree")
      .query({ path: teamDir });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const names = res.body.map((n: { name: string }) => n.name);
    expect(names).toContain("CLAUDE.md");
    expect(names).toContain("agents");
  });

  it("returns 200 with empty array for empty directory", async () => {
    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/tree")
      .query({ path: teamDir });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 400 VALIDATION_ERROR when path param is missing", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/files/tree");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("returns 403 FORBIDDEN_PATH when path is outside allowed roots", async () => {
    mockTeamModelFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      }),
    });
    (config as { dataRoot: string }).dataRoot = dataRootDir;

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/tree")
      .query({ path: "/etc" });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe("FORBIDDEN_PATH");
  });

  it("returns 404 NOT_A_DIRECTORY when path is a file", async () => {
    const filePath = path.join(teamDir, "README.md");
    await fsp.writeFile(filePath, "hello");

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/tree")
      .query({ path: filePath });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NOT_A_DIRECTORY");
  });

  it("returns 404 DIRECTORY_NOT_FOUND when directory does not exist", async () => {
    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/tree")
      .query({ path: path.join(teamDir, "nonexistent") });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("DIRECTORY_NOT_FOUND");
  });

  it("allows paths under dataRoot", async () => {
    const subDir = path.join(dataRootDir, "workspace-123");
    await fsp.mkdir(subDir, { recursive: true });
    await fsp.writeFile(path.join(subDir, "output.txt"), "result");

    // dataRoot is set to dataRootDir, so subDir should be allowed even with no teams
    mockTeamModelFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      }),
    });

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/tree")
      .query({ path: subDir });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe("GET /api/v1/files/content", () => {
  it("returns 200 with utf8 content for a text file under team dir", async () => {
    const content = "# Team CLAUDE.md";
    await fsp.writeFile(path.join(teamDir, "CLAUDE.md"), content);

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/content")
      .query({ path: path.join(teamDir, "CLAUDE.md") });

    expect(res.status).toBe(200);
    expect(res.body.mimeType).toBe("text/markdown");
    expect(res.body.encoding).toBe("utf8");
    expect(res.body.content).toBe(content);
    expect(res.body.size).toBeGreaterThan(0);
  });

  it("returns 200 with base64 for binary file under team dir", async () => {
    const binaryContent = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    await fsp.writeFile(path.join(teamDir, "logo.png"), binaryContent);

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/content")
      .query({ path: path.join(teamDir, "logo.png") });

    expect(res.status).toBe(200);
    expect(res.body.mimeType).toBe("image/png");
    expect(res.body.encoding).toBe("base64");
    expect(res.body.content).toBe(binaryContent.toString("base64"));
  });

  it("returns 400 VALIDATION_ERROR when path param is missing", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/files/content");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("returns 403 FORBIDDEN_PATH when file is outside allowed roots", async () => {
    mockTeamModelFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      }),
    });
    (config as { dataRoot: string }).dataRoot = dataRootDir;

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/content")
      .query({ path: "/etc/passwd" });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe("FORBIDDEN_PATH");
  });

  it("returns 404 FILE_NOT_FOUND when file does not exist", async () => {
    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/content")
      .query({ path: path.join(teamDir, "nonexistent.md") });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("FILE_NOT_FOUND");
  });

  it("returns 404 NOT_A_FILE when path is a directory", async () => {
    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/content")
      .query({ path: teamDir });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NOT_A_FILE");
  });

  it("returns file from subdirectory under team dir", async () => {
    await fsp.mkdir(path.join(teamDir, "agents"), { recursive: true });
    const content = "# Agent instructions";
    await fsp.writeFile(path.join(teamDir, "agents", "worker.md"), content);

    const app = createApp();
    const res = await request(app)
      .get("/api/v1/files/content")
      .query({ path: path.join(teamDir, "agents", "worker.md") });

    expect(res.status).toBe(200);
    expect(res.body.encoding).toBe("utf8");
    expect(res.body.content).toBe(content);
  });
});
