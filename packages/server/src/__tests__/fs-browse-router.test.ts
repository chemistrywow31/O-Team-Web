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

// Mock utils/service-error.js
vi.mock("../utils/service-error.js", () => ({
  ServiceError: MockServiceError,
}));

// Mock FsBrowseService (the service under test for this router)
vi.mock("../services/fs-browse-service.js", () => ({
  FsBrowseService: {
    listDirectories: vi.fn(),
  },
}));

// Mock ConfigService to prevent import errors
vi.mock("../services/config-service.js", () => ({
  ConfigService: {
    getConfigResponse: vi.fn(),
    updateConfig: vi.fn(),
    loadConfig: vi.fn(),
    saveConfig: vi.fn(),
    resolvedApiKey: vi.fn(),
  },
}));

// Mock TeamService to prevent import errors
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

// Mock WorkflowService
vi.mock("../services/workflow-service.js", () => ({
  WorkflowService: {
    create: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    update: vi.fn(),
    deleteById: vi.fn(),
  },
}));

// Mock RunService
vi.mock("../services/run-service.js", () => ({
  RunService: {
    createRun: vi.fn(),
    getRunById: vi.fn(),
    queryRuns: vi.fn(),
    approveNode: vi.fn(),
    rerunNode: vi.fn(),
    cancelRun: vi.fn(),
  },
}));

// Mock workflowRunner
vi.mock("../runner/workflow-runner.js", () => ({
  workflowRunner: {
    start: vi.fn().mockResolvedValue(undefined),
    approveNode: vi.fn(),
    rerunNode: vi.fn(),
    cancel: vi.fn(),
    followUpPrompt: vi.fn().mockResolvedValue(undefined),
  },
}));

// Mock log-service
vi.mock("../services/log-service.js", () => ({
  readLog: vi.fn(),
  truncateNodeLogs: vi.fn(),
}));

import { FsBrowseService } from "../services/fs-browse-service.js";

const mockListDirectories = FsBrowseService.listDirectories as ReturnType<typeof vi.fn>;

const fakeHomeListing = {
  currentPath: "/Users/testuser",
  entries: [
    { name: "Documents", path: "/Users/testuser/Documents", hasChildren: true },
    { name: "Desktop", path: "/Users/testuser/Desktop", hasChildren: false },
  ],
};

const fakeCustomListing = {
  currentPath: "/Users/wow/wrk",
  entries: [
    { name: "project-a", path: "/Users/wow/wrk/project-a", hasChildren: true },
    { name: "project-b", path: "/Users/wow/wrk/project-b", hasChildren: false },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/v1/fs/browse", () => {
  it("returns 200 with home listing when no path param provided", async () => {
    mockListDirectories.mockResolvedValue(fakeHomeListing);
    const app = createApp();

    const res = await request(app).get("/api/v1/fs/browse");

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("currentPath", "/Users/testuser");
    expect(res.body).toHaveProperty("entries");
    expect(Array.isArray(res.body.entries)).toBe(true);
    expect(res.body.entries).toHaveLength(2);
    expect(mockListDirectories).toHaveBeenCalledWith(undefined);
  });

  it("returns 200 with listing for a specific path", async () => {
    mockListDirectories.mockResolvedValue(fakeCustomListing);
    const app = createApp();

    const res = await request(app).get("/api/v1/fs/browse?path=/Users/wow/wrk");

    expect(res.status).toBe(200);
    expect(res.body.currentPath).toBe("/Users/wow/wrk");
    expect(res.body.entries).toHaveLength(2);
    expect(mockListDirectories).toHaveBeenCalledWith("/Users/wow/wrk");
  });

  it("returns 400 INVALID_PATH when service throws INVALID_PATH", async () => {
    mockListDirectories.mockRejectedValue(
      new MockServiceError("INVALID_PATH", "Path does not exist", 400),
    );
    const app = createApp();

    const res = await request(app).get("/api/v1/fs/browse?path=/nonexistent");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("INVALID_PATH");
  });

  it("returns 400 NOT_A_DIRECTORY when service throws NOT_A_DIRECTORY", async () => {
    mockListDirectories.mockRejectedValue(
      new MockServiceError("NOT_A_DIRECTORY", "Path is not a directory", 400),
    );
    const app = createApp();

    const res = await request(app).get("/api/v1/fs/browse?path=/some/file.txt");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("NOT_A_DIRECTORY");
  });

  it("returns 400 VALIDATION_ERROR when path contains .. traversal", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/fs/browse?path=../../etc");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
    // Service should NOT be called — validation rejects before reaching it
    expect(mockListDirectories).not.toHaveBeenCalled();
  });

  it("returns 403 when service throws PERMISSION_DENIED", async () => {
    mockListDirectories.mockRejectedValue(
      new MockServiceError("PERMISSION_DENIED", "Cannot read directory", 403),
    );
    const app = createApp();

    const res = await request(app).get("/api/v1/fs/browse?path=/restricted");

    expect(res.status).toBe(403);
    expect(res.body.error).toBe("PERMISSION_DENIED");
  });
});
