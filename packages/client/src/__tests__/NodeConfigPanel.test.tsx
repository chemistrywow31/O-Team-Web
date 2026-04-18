import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { WorkflowNode, NodeConfig } from "@o-team/shared";

/** Default config for test nodes. */
const defaultConfig: NodeConfig = {
  command: "claude --dangerously-skip-permissions",
  workingDir: "/workspace",
  readPaths: ["/src", "/docs"],
  writePaths: ["/output"],
  autoProceed: false,
  timeoutSeconds: 300,
  envOverrides: { API_KEY: "test-key" },
  prompt: "",
  model: "claude-sonnet-4-6",
  effort: "high",
};

/** Mock workflow node for tests. */
const mockNode: WorkflowNode = {
  id: "node-1",
  teamId: "team-1",
  teamSlug: "alpha-team",
  label: "Alpha Team",
  position: { x: 100, y: 200 },
  config: { ...defaultConfig },
};

/** Mock UI store state. */
const mockUIStoreDefaults = {
  selectedNodeId: null as string | null,
  selectNode: vi.fn(),
};

let mockUIStoreState = { ...mockUIStoreDefaults };

vi.mock("../stores/uiStore", () => ({
  useUIStore: (selector?: (state: typeof mockUIStoreState) => unknown) => {
    if (typeof selector === "function") {
      return selector(mockUIStoreState);
    }
    return mockUIStoreState;
  },
}));

/** Mock workflow store state. */
const mockWorkflowStoreDefaults = {
  nodes: [] as WorkflowNode[],
  updateNodeConfig: vi.fn(),
  updateNodes: vi.fn(),
};

let mockWorkflowStoreState = { ...mockWorkflowStoreDefaults };

vi.mock("../stores/workflowStore", () => ({
  useWorkflowStore: (selector?: (state: typeof mockWorkflowStoreState) => unknown) => {
    if (typeof selector === "function") {
      return selector(mockWorkflowStoreState);
    }
    return mockWorkflowStoreState;
  },
}));

import { NodeConfigPanel } from "../components/canvas/NodeConfigPanel";

describe("NodeConfigPanel", () => {
  beforeEach(() => {
    mockUIStoreState = {
      ...mockUIStoreDefaults,
      selectNode: vi.fn(),
    };
    mockWorkflowStoreState = {
      ...mockWorkflowStoreDefaults,
      updateNodeConfig: vi.fn(),
      updateNodes: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("renders panel without config fields when no node is selected", () => {
    mockUIStoreState.selectedNodeId = null;
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    // Panel is always in DOM for slide-in animation, but config fields are hidden
    expect(screen.queryByLabelText("Command")).toBeNull();
  });

  it("renders primary fields when a node is selected", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    expect(screen.getByTestId("config-panel")).toBeTruthy();
    expect(screen.getByText("Node Config")).toBeTruthy();

    // Label field (visible by default)
    const labelInput = screen.getByDisplayValue("Alpha Team");
    expect(labelInput).toBeTruthy();

    // Auto proceed toggle (visible by default)
    const toggle = screen.getByTestId("auto-proceed-toggle");
    expect(toggle).toBeTruthy();

    // Advanced toggle button (visible)
    const advancedToggle = screen.getByTestId("advanced-toggle");
    expect(advancedToggle).toBeTruthy();

    // Command field (hidden behind Advanced toggle)
    expect(screen.queryByDisplayValue("claude --dangerously-skip-permissions")).toBeNull();
  });

  it("shows advanced fields when Advanced toggle is clicked", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    // Click Advanced toggle
    const advancedToggle = screen.getByTestId("advanced-toggle");
    fireEvent.click(advancedToggle);

    // Command field now visible
    const commandInput = screen.getByDisplayValue("claude --dangerously-skip-permissions");
    expect(commandInput).toBeTruthy();

    // Working directory field now visible
    const workDirInput = screen.getByDisplayValue("/workspace");
    expect(workDirInput).toBeTruthy();

    // Read paths shown as tags
    expect(screen.getByText("/src")).toBeTruthy();
    expect(screen.getByText("/docs")).toBeTruthy();

    // Write paths shown as tags
    expect(screen.getByText("/output")).toBeTruthy();
  });

  it("label input updates trigger store updateNodes", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const labelInput = screen.getByDisplayValue("Alpha Team");
    fireEvent.change(labelInput, { target: { value: "New Label" } });

    expect(mockWorkflowStoreState.updateNodes).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: "node-1", label: "New Label" }),
      ])
    );
  });

  it("command input updates trigger store updateNodeConfig (via Advanced toggle)", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    // Expand Advanced section first
    fireEvent.click(screen.getByTestId("advanced-toggle"));

    const commandInput = screen.getByDisplayValue("claude --dangerously-skip-permissions");
    fireEvent.change(commandInput, { target: { value: "npm test" } });

    expect(mockWorkflowStoreState.updateNodeConfig).toHaveBeenCalledWith(
      "node-1",
      { command: "npm test" }
    );
  });

  it("autoProceed toggle calls updateNodeConfig", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const toggle = screen.getByTestId("auto-proceed-toggle");
    fireEvent.click(toggle);

    expect(mockWorkflowStoreState.updateNodeConfig).toHaveBeenCalledWith(
      "node-1",
      { autoProceed: true }
    );
  });

  it("close button calls selectNode(null)", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const closeBtn = screen.getByLabelText("Close");
    fireEvent.click(closeBtn);

    expect(mockUIStoreState.selectNode).toHaveBeenCalledWith(null);
  });

  it("renders model input and effort select with current values (team node)", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const modelInput = screen.getByTestId("node-model-input") as HTMLInputElement;
    expect(modelInput.value).toBe("claude-sonnet-4-6");

    const effortSelect = screen.getByTestId("node-effort-select") as HTMLSelectElement;
    expect(effortSelect.value).toBe("high");
  });

  it("model input changes call updateNodeConfig with model value", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const modelInput = screen.getByTestId("node-model-input");
    fireEvent.change(modelInput, { target: { value: "claude-opus-4-7" } });

    expect(mockWorkflowStoreState.updateNodeConfig).toHaveBeenCalledWith(
      "node-1",
      { model: "claude-opus-4-7" }
    );
  });

  it("blank model input sends undefined (inherit default)", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const modelInput = screen.getByTestId("node-model-input");
    fireEvent.change(modelInput, { target: { value: "" } });

    expect(mockWorkflowStoreState.updateNodeConfig).toHaveBeenCalledWith(
      "node-1",
      { model: undefined }
    );
  });

  it("effort select changes call updateNodeConfig with effort value", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const effortSelect = screen.getByTestId("node-effort-select");
    fireEvent.change(effortSelect, { target: { value: "max" } });

    expect(mockWorkflowStoreState.updateNodeConfig).toHaveBeenCalledWith(
      "node-1",
      { effort: "max" }
    );
  });

  it("blank effort select sends undefined (inherit default)", () => {
    mockUIStoreState.selectedNodeId = "node-1";
    mockWorkflowStoreState.nodes = [mockNode];

    render(<NodeConfigPanel />);

    const effortSelect = screen.getByTestId("node-effort-select");
    fireEvent.change(effortSelect, { target: { value: "" } });

    expect(mockWorkflowStoreState.updateNodeConfig).toHaveBeenCalledWith(
      "node-1",
      { effort: undefined }
    );
  });
});
