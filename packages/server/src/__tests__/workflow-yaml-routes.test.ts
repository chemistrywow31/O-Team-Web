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

// Mock WorkflowService with YAML methods
vi.mock("../services/workflow-service.js", () => ({
  WorkflowService: {
    create: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    update: vi.fn(),
    deleteById: vi.fn(),
    exportYaml: vi.fn(),
    importYaml: vi.fn(),
  },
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

vi.mock("../services/prompt-gen-service.js", () => ({
  PromptGenService: {
    generatePrompts: vi.fn(),
  },
}));

import { WorkflowService } from "../services/workflow-service.js";

const mockExportYaml = WorkflowService.exportYaml as unknown as ReturnType<typeof vi.fn>;
const mockImportYaml = WorkflowService.importYaml as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/v1/workflows/:workflowId/export", () => {
  it("returns YAML with application/x-yaml Content-Type and attachment Content-Disposition", async () => {
    mockExportYaml.mockResolvedValue({
      yaml: 'version: "1"\nname: Test Workflow\n',
      slug: "test-workflow",
    });
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows/507f1f77bcf86cd799439011/export");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/x-yaml");
    expect(res.headers["content-disposition"]).toBe('attachment; filename="test-workflow.yaml"');
    expect(res.text).toContain("version:");
    expect(res.text).toContain("name: Test Workflow");
    expect(mockExportYaml).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("returns 404 for non-existent workflow", async () => {
    mockExportYaml.mockRejectedValue(
      new MockServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404),
    );
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows/507f1f77bcf86cd799439012/export");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("WORKFLOW_NOT_FOUND");
  });

  it("returns 400 for invalid workflowId format", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows/bad-id/export");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });
});

describe("POST /api/v1/workflows/import", () => {
  it("returns 200 with import result for valid YAML", async () => {
    const importResult = {
      name: "Imported Workflow",
      description: "A workflow",
      nodes: [
        {
          id: "n1",
          teamId: "team-1",
          teamSlug: "scout",
          label: "Scout",
          position: { x: 0, y: 0 },
          config: {
            prompt: "test",
            autoProceed: false,
            timeoutSeconds: 300,
            envOverrides: {},
            command: "",
            workingDir: "",
            readPaths: [],
            writePaths: [],
          },
        },
      ],
      edges: [],
      unresolvedTeams: [],
    };
    mockImportYaml.mockResolvedValue(importResult);
    const app = createApp();

    const yamlContent = 'version: "1"\nname: Imported Workflow\nnodes:\n  - id: n1\n    teamSlug: scout\nedges: []';

    const res = await request(app)
      .post("/api/v1/workflows/import")
      .set("Content-Type", "text/yaml")
      .send(yamlContent);

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Imported Workflow");
    expect(res.body.nodes).toHaveLength(1);
    expect(res.body.unresolvedTeams).toEqual([]);
    expect(mockImportYaml).toHaveBeenCalled();
  });

  it("returns 400 for invalid YAML", async () => {
    mockImportYaml.mockRejectedValue(
      new MockServiceError("INVALID_YAML", "Invalid YAML syntax", 400),
    );
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows/import")
      .set("Content-Type", "text/yaml")
      .send('version: "1\nbroken');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("INVALID_YAML");
  });

  it("returns 400 for empty body", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows/import")
      .set("Content-Type", "text/yaml")
      .send("");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("EMPTY_BODY");
  });

  it("accepts text/plain Content-Type", async () => {
    const importResult = {
      name: "Test",
      description: "",
      nodes: [],
      edges: [],
      unresolvedTeams: [],
    };
    mockImportYaml.mockResolvedValue(importResult);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows/import")
      .set("Content-Type", "text/plain")
      .send('version: "1"\nname: Test\nnodes:\n  - id: n1\n    teamSlug: scout\nedges: []');

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Test");
  });
});
