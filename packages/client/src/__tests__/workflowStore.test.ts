import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Workflow, WorkflowNode, WorkflowEdge } from "@o-team/shared";

vi.mock("../lib/workflows-api", () => ({
  fetchWorkflows: vi.fn(),
  fetchWorkflow: vi.fn(),
  createWorkflow: vi.fn(),
  updateWorkflow: vi.fn(),
  deleteWorkflow: vi.fn(),
}));

vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "mock-nanoid-id"),
}));

import * as workflowsApi from "../lib/workflows-api";
import { useWorkflowStore } from "../stores/workflowStore";

const mockFetchWorkflow = vi.mocked(workflowsApi.fetchWorkflow);
const mockFetchWorkflows = vi.mocked(workflowsApi.fetchWorkflows);
const mockCreateWorkflow = vi.mocked(workflowsApi.createWorkflow);
const mockUpdateWorkflow = vi.mocked(workflowsApi.updateWorkflow);
const mockDeleteWorkflow = vi.mocked(workflowsApi.deleteWorkflow);

const mockNode1: WorkflowNode = {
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

const mockNode2: WorkflowNode = {
  id: "node-2",
  teamId: "team-def",
  teamSlug: "other-team",
  label: "Other Team",
  position: { x: 300, y: 200 },
  config: {

    command: "npm test",
    workingDir: "/workspace",
    readPaths: [],
    writePaths: [],
    autoProceed: true,
    timeoutSeconds: 600,
    envOverrides: {},
  },
};

const mockEdge1: WorkflowEdge = {
  id: "edge-1",
  source: "node-1",
  target: "node-2",
};

const mockWorkflow: Workflow = {
  _id: "wf-123",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [mockNode1, mockNode2],
  edges: [mockEdge1],
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

beforeEach(() => {
  vi.clearAllMocks();
  useWorkflowStore.setState({
    currentWorkflow: null,
    nodes: [],
    edges: [],
    isDirty: false,
    isLoading: false,
    error: null,
    deletedElements: null,
  });
});

describe("loadWorkflow", () => {
  it("sets isLoading=true, fetches workflow, sets nodes/edges/currentWorkflow, isDirty=false", async () => {
    mockFetchWorkflow.mockResolvedValue(mockWorkflow);

    const promise = useWorkflowStore.getState().loadWorkflow("wf-123");

    expect(useWorkflowStore.getState().isLoading).toBe(true);

    await promise;

    expect(mockFetchWorkflow).toHaveBeenCalledWith("wf-123");
    expect(useWorkflowStore.getState().currentWorkflow).toEqual(mockWorkflow);
    expect(useWorkflowStore.getState().nodes).toEqual(mockWorkflow.nodes);
    expect(useWorkflowStore.getState().edges).toEqual(mockWorkflow.edges);
    expect(useWorkflowStore.getState().isDirty).toBe(false);
    expect(useWorkflowStore.getState().isLoading).toBe(false);
    expect(useWorkflowStore.getState().error).toBeNull();
  });

  it("sets error on failure", async () => {
    mockFetchWorkflow.mockRejectedValue(new Error("Network error"));

    await useWorkflowStore.getState().loadWorkflow("bad-id");

    expect(useWorkflowStore.getState().error).toBe("Network error");
    expect(useWorkflowStore.getState().isLoading).toBe(false);
    expect(useWorkflowStore.getState().currentWorkflow).toBeNull();
  });
});

describe("createWorkflow", () => {
  it("creates workflow via API, sets currentWorkflow, isDirty=false", async () => {
    mockCreateWorkflow.mockResolvedValue(mockWorkflow);
    useWorkflowStore.setState({ nodes: [mockNode1], edges: [mockEdge1], isDirty: true });

    const result = await useWorkflowStore.getState().createWorkflow("Test Workflow", "A test workflow");

    expect(mockCreateWorkflow).toHaveBeenCalledWith({
      name: "Test Workflow",
      description: "A test workflow",
      nodes: [mockNode1],
      edges: [mockEdge1],
    });
    expect(result).toEqual(mockWorkflow);
    expect(useWorkflowStore.getState().currentWorkflow).toEqual(mockWorkflow);
    expect(useWorkflowStore.getState().isDirty).toBe(false);
  });
});

describe("updateWorkflow", () => {
  it("updates current workflow via API, sets isDirty=false", async () => {
    const updatedWorkflow = { ...mockWorkflow, name: "Updated" };
    mockUpdateWorkflow.mockResolvedValue(updatedWorkflow);
    useWorkflowStore.setState({
      currentWorkflow: mockWorkflow,
      nodes: [mockNode1],
      edges: [mockEdge1],
      isDirty: true,
    });

    await useWorkflowStore.getState().updateWorkflow();

    expect(mockUpdateWorkflow).toHaveBeenCalledWith("wf-123", {
      name: "Test Workflow",
      description: "A test workflow",
      nodes: [mockNode1],
      edges: [mockEdge1],
    });
    expect(useWorkflowStore.getState().currentWorkflow).toEqual(updatedWorkflow);
    expect(useWorkflowStore.getState().isDirty).toBe(false);
  });
});

describe("saveAsTemplate", () => {
  it("creates a template workflow without changing currentWorkflow", async () => {
    const templateWorkflow = { ...mockWorkflow, _id: "wf-template", isTemplate: true, name: "My Template" };
    mockCreateWorkflow.mockResolvedValue(templateWorkflow);
    useWorkflowStore.setState({
      currentWorkflow: mockWorkflow,
      nodes: [mockNode1],
      edges: [mockEdge1],
    });

    const result = await useWorkflowStore.getState().saveAsTemplate("My Template");

    expect(mockCreateWorkflow).toHaveBeenCalledWith({
      name: "My Template",
      isTemplate: true,
      nodes: [mockNode1],
      edges: [mockEdge1],
    });
    expect(result).toEqual(templateWorkflow);
    // currentWorkflow should NOT change
    expect(useWorkflowStore.getState().currentWorkflow).toEqual(mockWorkflow);
  });
});

describe("updateNodes", () => {
  it("sets nodes array and isDirty=true", () => {
    useWorkflowStore.getState().updateNodes([mockNode1]);

    expect(useWorkflowStore.getState().nodes).toEqual([mockNode1]);
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });
});

describe("updateEdges", () => {
  it("sets edges array and isDirty=true", () => {
    useWorkflowStore.getState().updateEdges([mockEdge1]);

    expect(useWorkflowStore.getState().edges).toEqual([mockEdge1]);
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });
});

describe("updateNodeConfig", () => {
  it("merges partial config into matching node, sets isDirty=true", () => {
    useWorkflowStore.setState({ nodes: [mockNode1, mockNode2] });

    useWorkflowStore.getState().updateNodeConfig("node-1", {
      command: "npm run test",
      timeoutSeconds: 600,
    });

    const updatedNodes = useWorkflowStore.getState().nodes;
    expect(updatedNodes[0].config.command).toBe("npm run test");
    expect(updatedNodes[0].config.timeoutSeconds).toBe(600);
    // Other config fields should remain unchanged
    expect(updatedNodes[0].config.workingDir).toBe("/workspace");
    expect(updatedNodes[0].config.autoProceed).toBe(false);
    // Second node should not be modified
    expect(updatedNodes[1].config.command).toBe("npm test");
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("does nothing if node ID is not found", () => {
    useWorkflowStore.setState({ nodes: [mockNode1], isDirty: false });

    useWorkflowStore.getState().updateNodeConfig("nonexistent", { command: "test" });

    expect(useWorkflowStore.getState().nodes[0].config.command).toBe("npm run build");
    // isDirty should still be set since the action ran
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });
});

describe("addNode", () => {
  it("creates a new node with nanoid id, default config, appends to nodes, isDirty=true", () => {
    useWorkflowStore.setState({ nodes: [mockNode1] });

    useWorkflowStore.getState().addNode("team-xyz", "xyz-team", "XYZ Team", { x: 500, y: 300 });

    const nodes = useWorkflowStore.getState().nodes;
    expect(nodes).toHaveLength(2);
    expect(nodes[1]).toEqual({
      id: "mock-nanoid-id",
      teamId: "team-xyz",
      teamSlug: "xyz-team",
      label: "XYZ Team",
      position: { x: 500, y: 300 },
      config: {
        command: "",
        workingDir: "",
        readPaths: [],
        writePaths: [],
        autoProceed: true,
        timeoutSeconds: 0,
        envOverrides: {},
        prompt: "",
      },
    });
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });
});

describe("deleteElements", () => {
  it("removes specified nodes and edges, stores in deletedElements, isDirty=true", () => {
    useWorkflowStore.setState({
      nodes: [mockNode1, mockNode2],
      edges: [mockEdge1],
    });

    useWorkflowStore.getState().deleteElements(["node-2"], []);

    expect(useWorkflowStore.getState().nodes).toEqual([mockNode1]);
    expect(useWorkflowStore.getState().isDirty).toBe(true);
    expect(useWorkflowStore.getState().deletedElements).not.toBeNull();
    expect(useWorkflowStore.getState().deletedElements?.nodes).toEqual([mockNode2]);
  });

  it("also removes edges connected to deleted nodes", () => {
    useWorkflowStore.setState({
      nodes: [mockNode1, mockNode2],
      edges: [mockEdge1],
    });

    useWorkflowStore.getState().deleteElements(["node-1"], []);

    // edge-1 connects node-1 to node-2, so it should be removed too
    expect(useWorkflowStore.getState().edges).toEqual([]);
    expect(useWorkflowStore.getState().deletedElements?.edges).toEqual([mockEdge1]);
  });

  it("removes specified edge IDs directly", () => {
    useWorkflowStore.setState({
      nodes: [mockNode1, mockNode2],
      edges: [mockEdge1],
    });

    useWorkflowStore.getState().deleteElements([], ["edge-1"]);

    expect(useWorkflowStore.getState().edges).toEqual([]);
    expect(useWorkflowStore.getState().nodes).toEqual([mockNode1, mockNode2]);
    expect(useWorkflowStore.getState().deletedElements?.edges).toEqual([mockEdge1]);
  });
});

describe("undoDelete", () => {
  it("restores deleted elements back to nodes and edges", () => {
    useWorkflowStore.setState({
      nodes: [mockNode1],
      edges: [],
      deletedElements: {
        nodes: [mockNode2],
        edges: [mockEdge1],
      },
    });

    useWorkflowStore.getState().undoDelete();

    expect(useWorkflowStore.getState().nodes).toEqual([mockNode1, mockNode2]);
    expect(useWorkflowStore.getState().edges).toEqual([mockEdge1]);
    expect(useWorkflowStore.getState().deletedElements).toBeNull();
  });

  it("does nothing when deletedElements is null", () => {
    useWorkflowStore.setState({
      nodes: [mockNode1],
      edges: [],
      deletedElements: null,
    });

    useWorkflowStore.getState().undoDelete();

    expect(useWorkflowStore.getState().nodes).toEqual([mockNode1]);
    expect(useWorkflowStore.getState().edges).toEqual([]);
  });
});

describe("resetWorkflow", () => {
  it("clears all state back to defaults", () => {
    useWorkflowStore.setState({
      currentWorkflow: mockWorkflow,
      nodes: [mockNode1],
      edges: [mockEdge1],
      isDirty: true,
      error: "some error",
      deletedElements: { nodes: [mockNode2], edges: [] },
    });

    useWorkflowStore.getState().resetWorkflow();

    expect(useWorkflowStore.getState().currentWorkflow).toBeNull();
    expect(useWorkflowStore.getState().nodes).toEqual([]);
    expect(useWorkflowStore.getState().edges).toEqual([]);
    expect(useWorkflowStore.getState().isDirty).toBe(false);
    expect(useWorkflowStore.getState().deletedElements).toBeNull();
    expect(useWorkflowStore.getState().error).toBeNull();
  });
});

describe("clearError", () => {
  it("resets error to null", () => {
    useWorkflowStore.setState({ error: "Something broke" });

    useWorkflowStore.getState().clearError();

    expect(useWorkflowStore.getState().error).toBeNull();
  });
});

describe("isDirty tracking", () => {
  it("updateNodes sets isDirty true", () => {
    useWorkflowStore.setState({ isDirty: false });
    useWorkflowStore.getState().updateNodes([mockNode1]);
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("updateEdges sets isDirty true", () => {
    useWorkflowStore.setState({ isDirty: false });
    useWorkflowStore.getState().updateEdges([mockEdge1]);
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("addNode sets isDirty true", () => {
    useWorkflowStore.setState({ isDirty: false });
    useWorkflowStore.getState().addNode("t", "t", "T", { x: 0, y: 0 });
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("deleteElements sets isDirty true", () => {
    useWorkflowStore.setState({ isDirty: false, nodes: [mockNode1], edges: [] });
    useWorkflowStore.getState().deleteElements(["node-1"], []);
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("updateNodeConfig sets isDirty true", () => {
    useWorkflowStore.setState({ isDirty: false, nodes: [mockNode1] });
    useWorkflowStore.getState().updateNodeConfig("node-1", { command: "test" });
    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("loadWorkflow sets isDirty false", async () => {
    mockFetchWorkflow.mockResolvedValue(mockWorkflow);
    useWorkflowStore.setState({ isDirty: true });

    await useWorkflowStore.getState().loadWorkflow("wf-123");

    expect(useWorkflowStore.getState().isDirty).toBe(false);
  });

  it("createWorkflow sets isDirty false", async () => {
    mockCreateWorkflow.mockResolvedValue(mockWorkflow);
    useWorkflowStore.setState({ isDirty: true });

    await useWorkflowStore.getState().createWorkflow("Test");

    expect(useWorkflowStore.getState().isDirty).toBe(false);
  });

  it("updateWorkflow sets isDirty false", async () => {
    mockUpdateWorkflow.mockResolvedValue(mockWorkflow);
    useWorkflowStore.setState({ currentWorkflow: mockWorkflow, isDirty: true });

    await useWorkflowStore.getState().updateWorkflow();

    expect(useWorkflowStore.getState().isDirty).toBe(false);
  });
});

describe("fetchWorkflowList", () => {
  it("calls fetchWorkflows with isTemplate=false and returns Workflow[]", async () => {
    const workflows = [mockWorkflow];
    mockFetchWorkflows.mockResolvedValue(workflows);

    const result = await useWorkflowStore.getState().fetchWorkflowList(false);

    expect(mockFetchWorkflows).toHaveBeenCalledWith(false);
    expect(result).toEqual(workflows);
  });

  it("calls fetchWorkflows with isTemplate=true and returns Workflow[]", async () => {
    const templates = [{ ...mockWorkflow, _id: "tpl-1", isTemplate: true }];
    mockFetchWorkflows.mockResolvedValue(templates);

    const result = await useWorkflowStore.getState().fetchWorkflowList(true);

    expect(mockFetchWorkflows).toHaveBeenCalledWith(true);
    expect(result).toEqual(templates);
  });

  it("does NOT set currentWorkflow (returns data only)", async () => {
    mockFetchWorkflows.mockResolvedValue([mockWorkflow]);
    useWorkflowStore.setState({ currentWorkflow: null });

    await useWorkflowStore.getState().fetchWorkflowList(false);

    expect(useWorkflowStore.getState().currentWorkflow).toBeNull();
  });
});

describe("loadFromTemplate", () => {
  const template: Workflow = {
    _id: "tpl-abc",
    name: "My Template",
    description: "A template",
    isTemplate: true,
    nodes: [mockNode1, mockNode2],
    edges: [mockEdge1],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  };

  it("sets nodes and edges from template", () => {
    useWorkflowStore.getState().loadFromTemplate(template);

    const state = useWorkflowStore.getState();
    expect(state.nodes).toHaveLength(2);
    expect(state.nodes[0].id).toBe("node-1");
    expect(state.nodes[1].id).toBe("node-2");
    expect(state.edges).toHaveLength(1);
    expect(state.edges[0].id).toBe("edge-1");
  });

  it("creates shallow copies of nodes and edges (not references)", () => {
    useWorkflowStore.getState().loadFromTemplate(template);

    const state = useWorkflowStore.getState();
    expect(state.nodes[0]).not.toBe(template.nodes[0]);
    expect(state.edges[0]).not.toBe(template.edges[0]);
  });

  it("sets isDirty=true", () => {
    useWorkflowStore.setState({ isDirty: false });
    useWorkflowStore.getState().loadFromTemplate(template);

    expect(useWorkflowStore.getState().isDirty).toBe(true);
  });

  it("sets currentWorkflow=null", () => {
    useWorkflowStore.setState({ currentWorkflow: mockWorkflow });
    useWorkflowStore.getState().loadFromTemplate(template);

    expect(useWorkflowStore.getState().currentWorkflow).toBeNull();
  });

  it("does not preserve template metadata (_id, name, isTemplate)", () => {
    useWorkflowStore.getState().loadFromTemplate(template);

    const state = useWorkflowStore.getState();
    // currentWorkflow is null, so template _id/name/isTemplate are not stored
    expect(state.currentWorkflow).toBeNull();
  });
});

describe("deleteWorkflowById", () => {
  it("calls deleteWorkflow API with correct id", async () => {
    mockDeleteWorkflow.mockResolvedValue(undefined);

    await useWorkflowStore.getState().deleteWorkflowById("wf-999");

    expect(mockDeleteWorkflow).toHaveBeenCalledWith("wf-999");
  });

  it("resets canvas when deleting current workflow", async () => {
    mockDeleteWorkflow.mockResolvedValue(undefined);
    useWorkflowStore.setState({
      currentWorkflow: mockWorkflow,
      nodes: [mockNode1],
      edges: [mockEdge1],
      isDirty: true,
    });

    await useWorkflowStore.getState().deleteWorkflowById("wf-123");

    const state = useWorkflowStore.getState();
    expect(state.currentWorkflow).toBeNull();
    expect(state.nodes).toEqual([]);
    expect(state.edges).toEqual([]);
    expect(state.isDirty).toBe(false);
  });

  it("does NOT reset canvas when deleting different workflow", async () => {
    mockDeleteWorkflow.mockResolvedValue(undefined);
    useWorkflowStore.setState({
      currentWorkflow: mockWorkflow,
      nodes: [mockNode1],
      edges: [mockEdge1],
      isDirty: true,
    });

    await useWorkflowStore.getState().deleteWorkflowById("wf-other");

    const state = useWorkflowStore.getState();
    expect(state.currentWorkflow).toEqual(mockWorkflow);
    expect(state.nodes).toEqual([mockNode1]);
    expect(state.edges).toEqual([mockEdge1]);
  });

  it("propagates API errors", async () => {
    mockDeleteWorkflow.mockRejectedValue(new Error("Delete failed"));

    await expect(
      useWorkflowStore.getState().deleteWorkflowById("wf-123")
    ).rejects.toThrow("Delete failed");
  });
});
