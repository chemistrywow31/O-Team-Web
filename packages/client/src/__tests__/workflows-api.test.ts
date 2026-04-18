import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/api-client", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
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

import { apiGet, apiPost, apiPut, apiDelete } from "../lib/api-client";
import {
  fetchWorkflows,
  fetchWorkflow,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
} from "../lib/workflows-api";
import type { Workflow, WorkflowNode, WorkflowEdge } from "@o-team/shared";

const mockApiGet = vi.mocked(apiGet);
const mockApiPost = vi.mocked(apiPost);
const mockApiPut = vi.mocked(apiPut);
const mockApiDelete = vi.mocked(apiDelete);

const mockNode: WorkflowNode = {
  id: "node-1",
  teamId: "team-abc",
  teamSlug: "my-team",
  label: "My Team",
  position: { x: 100, y: 200 },
  config: {
    command: "npm run build",
    workingDir: "/workspace",
    readPaths: [],
    writePaths: [],
    autoProceed: false,
    timeoutSeconds: 300,
    envOverrides: {},
  },
};

const mockEdge: WorkflowEdge = {
  id: "edge-1",
  source: "node-1",
  target: "node-2",
};

const mockWorkflow: Workflow = {
  _id: "wf-123",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [mockNode],
  edges: [mockEdge],
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchWorkflows", () => {
  it("calls GET /workflows and returns workflows array", async () => {
    mockApiGet.mockResolvedValue({ workflows: [mockWorkflow] });

    const result = await fetchWorkflows();

    expect(mockApiGet).toHaveBeenCalledWith("/workflows");
    expect(result).toEqual([mockWorkflow]);
  });

  it("calls GET /workflows?isTemplate=true when isTemplate is true", async () => {
    mockApiGet.mockResolvedValue({ workflows: [mockWorkflow] });

    const result = await fetchWorkflows(true);

    expect(mockApiGet).toHaveBeenCalledWith("/workflows?isTemplate=true");
    expect(result).toEqual([mockWorkflow]);
  });

  it("calls GET /workflows?isTemplate=false when isTemplate is false", async () => {
    mockApiGet.mockResolvedValue({ workflows: [] });

    const result = await fetchWorkflows(false);

    expect(mockApiGet).toHaveBeenCalledWith("/workflows?isTemplate=false");
    expect(result).toEqual([]);
  });
});

describe("fetchWorkflow", () => {
  it("calls GET /workflows/:id and returns a single workflow", async () => {
    mockApiGet.mockResolvedValue({ workflow: mockWorkflow });

    const result = await fetchWorkflow("wf-123");

    expect(mockApiGet).toHaveBeenCalledWith("/workflows/wf-123");
    expect(result).toEqual(mockWorkflow);
  });
});

describe("createWorkflow", () => {
  it("calls POST /workflows with data and returns created workflow", async () => {
    mockApiPost.mockResolvedValue({ workflow: mockWorkflow });

    const data = {
      name: "Test Workflow",
      description: "A test workflow",
      nodes: [mockNode],
      edges: [mockEdge],
    };

    const result = await createWorkflow(data);

    expect(mockApiPost).toHaveBeenCalledWith("/workflows", data);
    expect(result).toEqual(mockWorkflow);
  });

  it("supports isTemplate flag in create data", async () => {
    const templateWorkflow = { ...mockWorkflow, isTemplate: true };
    mockApiPost.mockResolvedValue({ workflow: templateWorkflow });

    const data = {
      name: "Template",
      isTemplate: true,
      nodes: [mockNode],
      edges: [mockEdge],
    };

    const result = await createWorkflow(data);

    expect(mockApiPost).toHaveBeenCalledWith("/workflows", data);
    expect(result.isTemplate).toBe(true);
  });
});

describe("updateWorkflow", () => {
  it("calls PUT /workflows/:id with data and returns updated workflow", async () => {
    const updatedWorkflow = { ...mockWorkflow, name: "Updated Name" };
    mockApiPut.mockResolvedValue({ workflow: updatedWorkflow });

    const data = {
      name: "Updated Name",
      description: "A test workflow",
      nodes: [mockNode],
      edges: [mockEdge],
    };

    const result = await updateWorkflow("wf-123", data);

    expect(mockApiPut).toHaveBeenCalledWith("/workflows/wf-123", data);
    expect(result).toEqual(updatedWorkflow);
  });
});

describe("deleteWorkflow", () => {
  it("calls DELETE /workflows/:id", async () => {
    mockApiDelete.mockResolvedValue(undefined);

    await deleteWorkflow("wf-123");

    expect(mockApiDelete).toHaveBeenCalledWith("/workflows/wf-123");
  });
});
