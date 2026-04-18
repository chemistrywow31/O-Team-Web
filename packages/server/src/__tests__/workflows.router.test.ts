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

// Mock WorkflowService and ServiceError
vi.mock("../services/workflow-service.js", () => ({
  WorkflowService: {
    create: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    update: vi.fn(),
    deleteById: vi.fn(),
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

import { WorkflowService } from "../services/workflow-service.js";
import { ServiceError } from "../services/team-service.js";

const mockCreate = WorkflowService.create as ReturnType<typeof vi.fn>;
const mockGetAll = WorkflowService.getAll as ReturnType<typeof vi.fn>;
const mockGetById = WorkflowService.getById as ReturnType<typeof vi.fn>;
const mockUpdate = WorkflowService.update as ReturnType<typeof vi.fn>;
const mockDeleteById = WorkflowService.deleteById as ReturnType<typeof vi.fn>;

const fakeWorkflow = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [],
  edges: [],
  createdAt: "2024-01-15T00:00:00.000Z",
  updatedAt: "2024-01-15T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/v1/workflows", () => {
  it("with valid { name, nodes, edges } returns 201 with { workflow }", async () => {
    mockCreate.mockResolvedValue(fakeWorkflow);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows")
      .send({ name: "Test Workflow", nodes: [], edges: [] });

    expect(res.status).toBe(201);
    expect(res.body.workflow).toBeDefined();
    expect(res.body.workflow.name).toBe("Test Workflow");
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Test Workflow", nodes: [], edges: [] }),
    );
  });

  it("with isTemplate: true returns 201 with isTemplate flag", async () => {
    const templateWf = { ...fakeWorkflow, isTemplate: true };
    mockCreate.mockResolvedValue(templateWf);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows")
      .send({ name: "Template", isTemplate: true, nodes: [], edges: [] });

    expect(res.status).toBe(201);
    expect(res.body.workflow.isTemplate).toBe(true);
  });

  it("without name returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows")
      .send({ nodes: [], edges: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with nodes as non-array returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows")
      .send({ name: "Test", nodes: "not-array", edges: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with edges as non-array returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows")
      .send({ name: "Test", nodes: [], edges: "not-array" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with name exceeding 200 chars returns 400", async () => {
    const longName = "A".repeat(201);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/workflows")
      .send({ name: longName, nodes: [], edges: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/v1/workflows", () => {
  it("returns 200 with { workflows: [...] }", async () => {
    mockGetAll.mockResolvedValue([fakeWorkflow]);
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows");

    expect(res.status).toBe(200);
    expect(res.body.workflows).toHaveLength(1);
    expect(res.body.workflows[0].name).toBe("Test Workflow");
    expect(mockGetAll).toHaveBeenCalledWith(expect.objectContaining({}));
  });

  it("with ?isTemplate=true returns 200 with only templates", async () => {
    const templates = [{ ...fakeWorkflow, isTemplate: true }];
    mockGetAll.mockResolvedValue(templates);
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows?isTemplate=true");

    expect(res.status).toBe(200);
    expect(res.body.workflows).toHaveLength(1);
    expect(mockGetAll).toHaveBeenCalledWith({ isTemplate: true });
  });

  it("without isTemplate query returns all workflows", async () => {
    mockGetAll.mockResolvedValue([]);
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows");

    expect(res.status).toBe(200);
    expect(mockGetAll).toHaveBeenCalledWith({});
  });
});

describe("GET /api/v1/workflows/:workflowId", () => {
  it("with valid ID returns 200 with { workflow }", async () => {
    mockGetById.mockResolvedValue(fakeWorkflow);
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows/507f1f77bcf86cd799439011");

    expect(res.status).toBe(200);
    expect(res.body.workflow).toBeDefined();
    expect(res.body.workflow.name).toBe("Test Workflow");
  });

  it("with invalid ID format returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows/not-valid-id");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with nonexistent ID returns 404 WORKFLOW_NOT_FOUND", async () => {
    mockGetById.mockRejectedValue(
      new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404),
    );
    const app = createApp();

    const res = await request(app).get("/api/v1/workflows/507f1f77bcf86cd799439012");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("WORKFLOW_NOT_FOUND");
  });
});

describe("PUT /api/v1/workflows/:workflowId", () => {
  it("with valid data returns 200 with { workflow }", async () => {
    const updated = { ...fakeWorkflow, name: "Updated Name" };
    mockUpdate.mockResolvedValue(updated);
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/workflows/507f1f77bcf86cd799439011")
      .send({ name: "Updated Name", nodes: [], edges: [] });

    expect(res.status).toBe(200);
    expect(res.body.workflow.name).toBe("Updated Name");
    expect(mockUpdate).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439011",
      expect.objectContaining({ name: "Updated Name", nodes: [], edges: [] }),
    );
  });

  it("with invalid ID format returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/workflows/bad-id")
      .send({ name: "Test", nodes: [], edges: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("without name returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/workflows/507f1f77bcf86cd799439011")
      .send({ nodes: [], edges: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with name exceeding 200 chars returns 400", async () => {
    const longName = "A".repeat(201);
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/workflows/507f1f77bcf86cd799439011")
      .send({ name: longName, nodes: [], edges: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with active run returns 409 WORKFLOW_HAS_ACTIVE_RUN", async () => {
    mockUpdate.mockRejectedValue(
      new ServiceError("WORKFLOW_HAS_ACTIVE_RUN", "Cannot modify workflow with an active run", 409),
    );
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/workflows/507f1f77bcf86cd799439011")
      .send({ name: "X", nodes: [], edges: [] });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("WORKFLOW_HAS_ACTIVE_RUN");
  });

  it("with nonexistent ID returns 404 WORKFLOW_NOT_FOUND", async () => {
    mockUpdate.mockRejectedValue(
      new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404),
    );
    const app = createApp();

    const res = await request(app)
      .put("/api/v1/workflows/507f1f77bcf86cd799439012")
      .send({ name: "X", nodes: [], edges: [] });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("WORKFLOW_NOT_FOUND");
  });
});

describe("DELETE /api/v1/workflows/:workflowId", () => {
  it("returns 204 for valid deletion", async () => {
    mockDeleteById.mockResolvedValue(undefined);
    const app = createApp();

    const res = await request(app).delete("/api/v1/workflows/507f1f77bcf86cd799439011");

    expect(res.status).toBe(204);
    expect(mockDeleteById).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("with active run returns 409 WORKFLOW_HAS_ACTIVE_RUN", async () => {
    mockDeleteById.mockRejectedValue(
      new ServiceError("WORKFLOW_HAS_ACTIVE_RUN", "Cannot modify workflow with an active run", 409),
    );
    const app = createApp();

    const res = await request(app).delete("/api/v1/workflows/507f1f77bcf86cd799439011");

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("WORKFLOW_HAS_ACTIVE_RUN");
  });

  it("with nonexistent ID returns 404 WORKFLOW_NOT_FOUND", async () => {
    mockDeleteById.mockRejectedValue(
      new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404),
    );
    const app = createApp();

    const res = await request(app).delete("/api/v1/workflows/507f1f77bcf86cd799439012");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("WORKFLOW_NOT_FOUND");
  });

  it("with invalid ID format returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app).delete("/api/v1/workflows/bad-id");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });
});
