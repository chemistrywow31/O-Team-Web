import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { Workflow } from "@o-team/shared";

/** Mock workflow for tests. */
const mockWorkflow: Workflow = {
  _id: "wf-1",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [],
  edges: [],
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

/** Mock workflow store defaults. */
const mockStoreDefaults = {
  currentWorkflow: null as Workflow | null,
  isDirty: false,
  isLoading: false,
  createWorkflow: vi.fn(),
  updateWorkflow: vi.fn(),
  saveAsTemplate: vi.fn(),
};

let mockStoreState = { ...mockStoreDefaults };

vi.mock("../stores/workflowStore", () => ({
  useWorkflowStore: (selector?: (state: typeof mockStoreState) => unknown) => {
    if (typeof selector === "function") {
      return selector(mockStoreState);
    }
    return mockStoreState;
  },
}));

/** Mock runStore defaults for RunControls rendered inside Toolbar. */
const mockRunStoreDefaults = {
  activeRun: null,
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

import { Toolbar } from "../components/canvas/Toolbar";

describe("Toolbar", () => {
  beforeEach(() => {
    mockStoreState = {
      ...mockStoreDefaults,
      createWorkflow: vi.fn(),
      updateWorkflow: vi.fn(),
      saveAsTemplate: vi.fn(),
    };
    mockRunStoreState = {
      ...mockRunStoreDefaults,
      startRun: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("displays 'Untitled Workflow' when no current workflow", () => {
    mockStoreState.currentWorkflow = null;

    render(<Toolbar />);

    expect(screen.getByText("Untitled Workflow")).toBeTruthy();
  });

  it("displays workflow name when current workflow exists", () => {
    mockStoreState.currentWorkflow = mockWorkflow;

    render(<Toolbar />);

    expect(screen.getByText("Test Workflow")).toBeTruthy();
  });

  it("Save button is disabled when isDirty is false", () => {
    mockStoreState.isDirty = false;

    render(<Toolbar />);

    const saveBtn = screen.getByTestId("save-btn");
    expect(saveBtn.hasAttribute("disabled")).toBe(true);
  });

  it("Save button is enabled when isDirty is true", () => {
    mockStoreState.isDirty = true;

    render(<Toolbar />);

    const saveBtn = screen.getByTestId("save-btn");
    expect(saveBtn.hasAttribute("disabled")).toBe(false);
  });

  it("Run button is disabled when no workflow loaded", () => {
    mockStoreState.currentWorkflow = null;

    render(<Toolbar />);

    const runBtn = screen.getByTestId("run-btn");
    expect(runBtn.hasAttribute("disabled")).toBe(true);
  });

  it("shows dirty dot indicator when isDirty is true", () => {
    mockStoreState.isDirty = true;

    render(<Toolbar />);

    expect(screen.getByTestId("dirty-dot")).toBeTruthy();
  });

  it("does not show dirty dot when isDirty is false", () => {
    mockStoreState.isDirty = false;

    render(<Toolbar />);

    expect(screen.queryByTestId("dirty-dot")).toBeNull();
  });

  it("clicking Save on existing workflow calls updateWorkflow", () => {
    mockStoreState.currentWorkflow = mockWorkflow;
    mockStoreState.isDirty = true;

    render(<Toolbar />);

    const saveBtn = screen.getByTestId("save-btn");
    fireEvent.click(saveBtn);

    expect(mockStoreState.updateWorkflow).toHaveBeenCalled();
  });

  it("clicking Save on new workflow opens NameDialog", () => {
    mockStoreState.currentWorkflow = null;
    mockStoreState.isDirty = true;

    render(<Toolbar />);

    const saveBtn = screen.getByTestId("save-btn");
    fireEvent.click(saveBtn);

    expect(screen.getByText("Save Workflow")).toBeTruthy();
    expect(screen.getByPlaceholderText("Enter name...")).toBeTruthy();
  });

  it("Save as Template opens NameDialog with default name", () => {
    mockStoreState.currentWorkflow = mockWorkflow;

    render(<Toolbar />);

    const templateBtn = screen.getByTestId("template-btn");
    fireEvent.click(templateBtn);

    // Dialog title "Save as Template" is rendered as h2 inside the dialog
    expect(screen.getByRole("dialog", { name: "Save as Template" })).toBeTruthy();
    expect(screen.getByDisplayValue("Test Workflow Template")).toBeTruthy();
  });

  it("confirming name in NameDialog for save calls createWorkflow", () => {
    mockStoreState.currentWorkflow = null;
    mockStoreState.isDirty = true;
    mockStoreState.createWorkflow = vi.fn().mockResolvedValue(mockWorkflow);

    render(<Toolbar />);

    // Open dialog
    fireEvent.click(screen.getByTestId("save-btn"));

    // Type name
    const input = screen.getByPlaceholderText("Enter name...");
    fireEvent.change(input, { target: { value: "My Workflow" } });

    // Confirm
    fireEvent.click(screen.getByText("Confirm"));

    expect(mockStoreState.createWorkflow).toHaveBeenCalledWith("My Workflow");
  });

  it("confirming name in NameDialog for template calls saveAsTemplate", () => {
    mockStoreState.currentWorkflow = mockWorkflow;

    render(<Toolbar />);

    // Open dialog
    fireEvent.click(screen.getByTestId("template-btn"));

    // Confirm with default name
    fireEvent.click(screen.getByText("Confirm"));

    expect(mockStoreState.saveAsTemplate).toHaveBeenCalledWith("Test Workflow Template");
  });

  it("canceling NameDialog closes it without calling store", () => {
    mockStoreState.currentWorkflow = null;
    mockStoreState.isDirty = true;

    render(<Toolbar />);

    // Open dialog
    fireEvent.click(screen.getByTestId("save-btn"));
    expect(screen.getByText("Save Workflow")).toBeTruthy();

    // Cancel
    fireEvent.click(screen.getByText("Cancel"));

    expect(screen.queryByText("Save Workflow")).toBeNull();
    expect(mockStoreState.createWorkflow).not.toHaveBeenCalled();
  });

  it("renders New button", () => {
    render(<Toolbar />);
    const newBtn = screen.getByTestId("new-btn");
    expect(newBtn).toBeTruthy();
    expect(newBtn.textContent).toBe("New");
  });

  it("renders browser toggle button", () => {
    render(<Toolbar />);
    expect(screen.getByTestId("browser-toggle-btn")).toBeTruthy();
  });

  it("clicking New calls onNewWorkflow", () => {
    const onNewWorkflow = vi.fn();
    render(<Toolbar onNewWorkflow={onNewWorkflow} />);

    fireEvent.click(screen.getByTestId("new-btn"));

    expect(onNewWorkflow).toHaveBeenCalled();
  });

  it("clicking New with unsaved changes shows confirm", () => {
    mockStoreState.isDirty = true;
    const onNewWorkflow = vi.fn();

    render(<Toolbar onNewWorkflow={onNewWorkflow} />);

    fireEvent.click(screen.getByTestId("new-btn"));

    expect(screen.getByTestId("confirm-dialog")).toBeDefined();
    expect(onNewWorkflow).not.toHaveBeenCalled();
  });

  it("clicking browser toggle calls onBrowserToggle", () => {
    const onBrowserToggle = vi.fn();
    render(<Toolbar onBrowserToggle={onBrowserToggle} />);

    fireEvent.click(screen.getByTestId("browser-toggle-btn"));

    expect(onBrowserToggle).toHaveBeenCalled();
  });

  it("browser toggle has active state when browserOpen=true", () => {
    render(<Toolbar browserOpen={true} />);

    const toggleBtn = screen.getByTestId("browser-toggle-btn");
    expect(toggleBtn.className).toContain("toolbar__btn--active");
  });
});
