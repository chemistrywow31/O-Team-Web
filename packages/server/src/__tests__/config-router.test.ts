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

// Mock ConfigService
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
    create: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    approveNode: vi.fn(),
    rerunNode: vi.fn(),
    cancelRun: vi.fn(),
  },
}));

import { ConfigService } from "../services/config-service.js";

const mockGetConfigResponse = ConfigService.getConfigResponse as ReturnType<typeof vi.fn>;
const mockUpdateConfig = ConfigService.updateConfig as ReturnType<typeof vi.fn>;

const fakeConfigResponse = {
  dataRoot: "/data",
  uploadMaxMb: 100,
  defaultTimeoutSeconds: 300,
  apiKeyConfigured: true,
  autoCleanupDays: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/v1/config", () => {
  it("returns 200 with ConfigResponse shape", async () => {
    mockGetConfigResponse.mockResolvedValue(fakeConfigResponse);
    const app = createApp();

    const res = await request(app).get("/api/v1/config");

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("dataRoot");
    expect(res.body).toHaveProperty("uploadMaxMb");
    expect(res.body).toHaveProperty("defaultTimeoutSeconds");
    expect(res.body).toHaveProperty("apiKeyConfigured");
    expect(res.body).toHaveProperty("autoCleanupDays");
  });

  it("returns apiKeyConfigured boolean, not the actual key", async () => {
    mockGetConfigResponse.mockResolvedValue(fakeConfigResponse);
    const app = createApp();

    const res = await request(app).get("/api/v1/config");

    expect(res.status).toBe(200);
    expect(typeof res.body.apiKeyConfigured).toBe("boolean");
    expect(res.body.apiKey).toBeUndefined();
  });
});

describe("PUT /api/v1/config", () => {
  it("with { uploadMaxMb: 200 } returns 200 with updated value", async () => {
    const updatedConfig = {
      uploadMaxMb: 200,
      defaultTimeoutSeconds: 300,
      autoCleanupDays: null,
      bindHost: "127.0.0.1",
    };
    mockUpdateConfig.mockResolvedValue(updatedConfig);
    mockGetConfigResponse.mockResolvedValue({
      ...fakeConfigResponse,
      uploadMaxMb: 200,
    });
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/config")
      .send({ uploadMaxMb: 200 });

    expect(res.status).toBe(200);
    expect(res.body.config.uploadMaxMb).toBe(200);
  });

  it("with partial body only updates specified fields", async () => {
    mockUpdateConfig.mockResolvedValue({
      uploadMaxMb: 100,
      defaultTimeoutSeconds: 600,
      autoCleanupDays: null,
      bindHost: "127.0.0.1",
    });
    mockGetConfigResponse.mockResolvedValue({
      ...fakeConfigResponse,
      defaultTimeoutSeconds: 600,
    });
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/config")
      .send({ defaultTimeoutSeconds: 600 });

    expect(res.status).toBe(200);
    expect(mockUpdateConfig).toHaveBeenCalledWith(
      expect.objectContaining({ defaultTimeoutSeconds: 600 }),
    );
  });

  it("with { uploadMaxMb: -1 } returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/config")
      .send({ uploadMaxMb: -1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with { defaultTimeoutSeconds: 30 } returns 400 (below min 60)", async () => {
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/config")
      .send({ defaultTimeoutSeconds: 30 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with { defaultTimeoutSeconds: 100000 } returns 400 (above max 86400)", async () => {
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/config")
      .send({ defaultTimeoutSeconds: 100000 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });
});
