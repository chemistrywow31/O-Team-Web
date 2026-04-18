import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/workflow.model.js", () => ({
  WorkflowModel: {
    create: vi.fn(),
    find: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
}));

vi.mock("../models/run.model.js", () => ({
  RunModel: {
    findOne: vi.fn(),
  },
}));

import { WorkflowModel } from "../models/workflow.model.js";
import { RunModel } from "../models/run.model.js";
import { WorkflowService } from "../services/workflow-service.js";
import { ServiceError } from "../services/team-service.js";

const mockCreate = WorkflowModel.create as ReturnType<typeof vi.fn>;
const mockFind = WorkflowModel.find as ReturnType<typeof vi.fn>;
const mockFindById = WorkflowModel.findById as ReturnType<typeof vi.fn>;
const mockFindByIdAndUpdate = WorkflowModel.findByIdAndUpdate as ReturnType<typeof vi.fn>;
const mockFindByIdAndDelete = WorkflowModel.findByIdAndDelete as ReturnType<typeof vi.fn>;
const mockRunFindOne = RunModel.findOne as ReturnType<typeof vi.fn>;

const fakeWorkflow = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [],
  edges: [],
  createdAt: new Date("2024-01-15"),
  updatedAt: new Date("2024-01-15"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("WorkflowService.create", () => {
  it("creates a workflow with name, nodes, and edges", async () => {
    mockCreate.mockResolvedValue(fakeWorkflow);

    const result = await WorkflowService.create({
      name: "Test Workflow",
      description: "A test workflow",
      nodes: [],
      edges: [],
    });

    expect(mockCreate).toHaveBeenCalledWith({
      name: "Test Workflow",
      description: "A test workflow",
      nodes: [],
      edges: [],
    });
    expect(result).toEqual(fakeWorkflow);
  });

  it("creates a workflow with isTemplate flag", async () => {
    const templateWorkflow = { ...fakeWorkflow, isTemplate: true };
    mockCreate.mockResolvedValue(templateWorkflow);

    const result = await WorkflowService.create({
      name: "Template Workflow",
      isTemplate: true,
      nodes: [],
      edges: [],
    });

    expect(mockCreate).toHaveBeenCalledWith({
      name: "Template Workflow",
      isTemplate: true,
      nodes: [],
      edges: [],
    });
    expect(result.isTemplate).toBe(true);
  });

  it("creates a workflow with empty nodes and edges", async () => {
    mockCreate.mockResolvedValue(fakeWorkflow);

    const result = await WorkflowService.create({
      name: "Empty Workflow",
      nodes: [],
      edges: [],
    });

    expect(result.nodes).toEqual([]);
    expect(result.edges).toEqual([]);
  });
});

describe("WorkflowService.getAll", () => {
  it("returns all workflows sorted by updatedAt descending", async () => {
    const workflows = [fakeWorkflow, { ...fakeWorkflow, _id: "2", name: "Second" }];
    mockFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(workflows),
        }),
      }),
    });

    const result = await WorkflowService.getAll();

    expect(result).toEqual(workflows);
    expect(mockFind).toHaveBeenCalledWith({});
  });

  it("filters by isTemplate when provided", async () => {
    const templates = [{ ...fakeWorkflow, isTemplate: true }];
    mockFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(templates),
        }),
      }),
    });

    const result = await WorkflowService.getAll({ isTemplate: true });

    expect(result).toEqual(templates);
    expect(mockFind).toHaveBeenCalledWith({ isTemplate: true });
  });

  it("returns all workflows when filter has no isTemplate", async () => {
    mockFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue([]),
        }),
      }),
    });

    await WorkflowService.getAll();

    expect(mockFind).toHaveBeenCalledWith({});
  });
});

describe("WorkflowService.getById", () => {
  it("returns workflow when found", async () => {
    mockFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeWorkflow),
      }),
    });

    const result = await WorkflowService.getById("507f1f77bcf86cd799439011");

    expect(result).toEqual(fakeWorkflow);
    expect(mockFindById).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("throws WORKFLOW_NOT_FOUND when workflow does not exist", async () => {
    mockFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(WorkflowService.getById("nonexistent")).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.getById("nonexistent");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_NOT_FOUND");
      expect(err.status).toBe(404);
    }
  });
});

describe("WorkflowService.update", () => {
  it("updates workflow and returns the updated document", async () => {
    const updated = { ...fakeWorkflow, name: "Updated Name" };
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });
    mockFindByIdAndUpdate.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(updated),
      }),
    });

    const result = await WorkflowService.update("507f1f77bcf86cd799439011", {
      name: "Updated Name",
      nodes: [],
      edges: [],
    });

    expect(result).toEqual(updated);
    expect(mockRunFindOne).toHaveBeenCalledWith({
      workflowId: "507f1f77bcf86cd799439011",
      state: { $in: ["PENDING", "RUNNING"] },
    });
    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439011",
      {
        $set: {
          name: "Updated Name",
          description: "",
          nodes: [],
          edges: [],
        },
      },
      { new: true, runValidators: true },
    );
  });

  it("passes description when provided", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });
    mockFindByIdAndUpdate.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeWorkflow),
      }),
    });

    await WorkflowService.update("507f1f77bcf86cd799439011", {
      name: "Test",
      description: "New description",
      nodes: [],
      edges: [],
    });

    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439011",
      {
        $set: {
          name: "Test",
          description: "New description",
          nodes: [],
          edges: [],
        },
      },
      { new: true, runValidators: true },
    );
  });

  it("throws WORKFLOW_NOT_FOUND when workflow does not exist", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });
    mockFindByIdAndUpdate.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(
      WorkflowService.update("nonexistent", { name: "X", nodes: [], edges: [] }),
    ).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.update("nonexistent", { name: "X", nodes: [], edges: [] });
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_NOT_FOUND");
      expect(err.status).toBe(404);
    }
  });

  it("throws WORKFLOW_HAS_ACTIVE_RUN when an active run exists", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({ _id: "run1", state: "RUNNING" }),
      }),
    });

    await expect(
      WorkflowService.update("507f1f77bcf86cd799439011", {
        name: "X",
        nodes: [],
        edges: [],
      }),
    ).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.update("507f1f77bcf86cd799439011", {
        name: "X",
        nodes: [],
        edges: [],
      });
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_HAS_ACTIVE_RUN");
      expect(err.status).toBe(409);
    }
  });
});

describe("WorkflowService.deleteById", () => {
  it("deletes workflow and returns void", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });
    mockFindByIdAndDelete.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeWorkflow),
      }),
    });

    await expect(
      WorkflowService.deleteById("507f1f77bcf86cd799439011"),
    ).resolves.toBeUndefined();

    expect(mockRunFindOne).toHaveBeenCalledWith({
      workflowId: "507f1f77bcf86cd799439011",
      state: { $in: ["PENDING", "RUNNING"] },
    });
    expect(mockFindByIdAndDelete).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("throws WORKFLOW_NOT_FOUND when workflow does not exist", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });
    mockFindByIdAndDelete.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(WorkflowService.deleteById("nonexistent")).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.deleteById("nonexistent");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_NOT_FOUND");
      expect(err.status).toBe(404);
    }
  });

  it("throws WORKFLOW_HAS_ACTIVE_RUN when an active run exists", async () => {
    mockRunFindOne.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue({ _id: "run1", state: "PENDING" }),
      }),
    });

    await expect(
      WorkflowService.deleteById("507f1f77bcf86cd799439011"),
    ).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.deleteById("507f1f77bcf86cd799439011");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_HAS_ACTIVE_RUN");
      expect(err.status).toBe(409);
    }
  });
});
