import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { Workflow, Run } from "@o-team/shared";

/** Mock workflow. */
const mockWorkflow: Workflow = {
  _id: "wf-1",
  name: "Test Workflow",
  description: "",
  isTemplate: false,
  nodes: [],
  edges: [],
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

/** Mock run. */
const mockRun: Run = {
  _id: "r-1",
  runId: "2026-03-23-001",
  workflowId: "wf-1",
  workflowSnapshot: mockWorkflow,
  taskName: "task-001",
  state: "RUNNING",
  workspaceRoot: "/tmp/runs/2026-03-23-001",
  nodes: [],
  currentNodeIndex: 0,
  startedAt: new Date(),
  finishedAt: null,
  createdAt: new Date(),
};

/** Mock workflowStore state. */
const mockWorkflowStoreDefaults = {
  currentWorkflow: null as Workflow | null,
  isDirty: false,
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

/** Mock runStore state. */
const mockRunStoreDefaults = {
  activeRun: null as Run | null,
  isLoading: false,
  startRun: vi.fn(),
};

let mockRunStoreState = { ...mockRunStoreDefaults };

vi.mock("../stores/runStore", () => ({
  useRunStore: (selector?: (state: typeof mockRunStoreState) => unknown) => {
    if (typeof selector === "function") {
      return selector(mockRunStoreState);
    }
    return mockRunStoreState;
  },
}));

import { RunControls } from "../components/canvas/RunControls";

describe("RunControls", () => {
  beforeEach(() => {
    mockWorkflowStoreState = { ...mockWorkflowStoreDefaults };
    mockRunStoreState = {
      ...mockRunStoreDefaults,
      startRun: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("renders mode toggle with Step-by-Step selected by default", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;

    render(<RunControls />);

    const stepBtn = screen.getByTestId("mode-step-by-step");
    const autoBtn = screen.getByTestId("mode-full-auto");

    expect(stepBtn.className).toContain("run-controls__mode-btn--active");
    expect(autoBtn.className).not.toContain("run-controls__mode-btn--active");
  });

  it("clicking Full-Auto changes mode selection", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;

    render(<RunControls />);

    const autoBtn = screen.getByTestId("mode-full-auto");
    fireEvent.click(autoBtn);

    expect(autoBtn.className).toContain("run-controls__mode-btn--active");
    expect(
      screen.getByTestId("mode-step-by-step").className
    ).not.toContain("run-controls__mode-btn--active");
  });

  it("Run button disabled when no currentWorkflow", () => {
    mockWorkflowStoreState.currentWorkflow = null;

    render(<RunControls />);

    const runBtn = screen.getByTestId("run-btn");
    expect(runBtn.hasAttribute("disabled")).toBe(true);
  });

  it("Run button disabled when activeRun exists", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;
    mockRunStoreState.activeRun = mockRun;

    render(<RunControls />);

    const runBtn = screen.getByTestId("run-btn");
    expect(runBtn.hasAttribute("disabled")).toBe(true);
  });

  it("Run button disabled when workflow has unsaved changes", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;
    mockWorkflowStoreState.isDirty = true;

    render(<RunControls />);

    const runBtn = screen.getByTestId("run-btn");
    expect(runBtn.hasAttribute("disabled")).toBe(true);
  });

  it("Run button enabled when workflow saved and no active run", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;
    mockWorkflowStoreState.isDirty = false;
    mockRunStoreState.activeRun = null;

    render(<RunControls />);

    const runBtn = screen.getByTestId("run-btn");
    expect(runBtn.hasAttribute("disabled")).toBe(false);
  });

  it("clicking Run calls startRun with workflowId and selected mode", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;

    render(<RunControls />);

    const runBtn = screen.getByTestId("run-btn");
    fireEvent.click(runBtn);

    expect(mockRunStoreState.startRun).toHaveBeenCalledWith("wf-1", "step-by-step", undefined);
  });

  it("clicking Run after selecting Full-Auto calls startRun with full-auto", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;

    render(<RunControls />);

    fireEvent.click(screen.getByTestId("mode-full-auto"));
    fireEvent.click(screen.getByTestId("run-btn"));

    expect(mockRunStoreState.startRun).toHaveBeenCalledWith("wf-1", "full-auto", undefined);
  });

  it("renders task name input field", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;

    render(<RunControls />);

    const taskNameInput = screen.getByTestId("task-name-input");
    expect(taskNameInput).toBeTruthy();
  });

  it("passes taskName to startRun when filled", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;

    render(<RunControls />);

    const taskNameInput = screen.getByTestId("task-name-input");
    fireEvent.change(taskNameInput, { target: { value: "fix-login-bug" } });
    fireEvent.click(screen.getByTestId("run-btn"));

    expect(mockRunStoreState.startRun).toHaveBeenCalledWith("wf-1", "step-by-step", "fix-login-bug");
  });

  it("shows 'Starting...' text when isLoading is true", () => {
    mockWorkflowStoreState.currentWorkflow = mockWorkflow;
    mockRunStoreState.isLoading = true;

    render(<RunControls />);

    expect(screen.getByText("Starting...")).toBeTruthy();
  });
});
