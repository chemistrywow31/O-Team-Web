import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import type { Workflow } from "@o-team/shared";

/** Test workflow fixtures. */
const mockWorkflows: Workflow[] = [
  {
    _id: "wf-1",
    name: "My Workflow",
    description: "First workflow",
    isTemplate: false,
    nodes: [
      { id: "n1", teamId: "t1", teamSlug: "team-a", label: "Team A", position: { x: 0, y: 0 }, config: { command: "", workingDir: "", readPaths: [], writePaths: [], autoProceed: true, timeoutSeconds: 300, envOverrides: {} } },
      { id: "n2", teamId: "t2", teamSlug: "team-b", label: "Team B", position: { x: 200, y: 0 }, config: { command: "", workingDir: "", readPaths: [], writePaths: [], autoProceed: true, timeoutSeconds: 300, envOverrides: {} } },
    ],
    edges: [],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-03-20"),
  },
  {
    _id: "wf-2",
    name: "Second Workflow",
    description: "",
    isTemplate: false,
    nodes: [],
    edges: [],
    createdAt: new Date("2026-02-01"),
    updatedAt: new Date("2026-03-22"),
  },
];

const mockTemplates: Workflow[] = [
  {
    _id: "tmpl-1",
    name: "Template A",
    description: "",
    isTemplate: true,
    nodes: [
      { id: "n1", teamId: "t1", teamSlug: "team-a", label: "Team A", position: { x: 0, y: 0 }, config: { command: "", workingDir: "", readPaths: [], writePaths: [], autoProceed: true, timeoutSeconds: 300, envOverrides: {} } },
    ],
    edges: [],
    createdAt: new Date("2026-01-15"),
    updatedAt: new Date("2026-03-10"),
  },
];

/** Mock store state. */
const mockStoreDefaults = {
  currentWorkflow: null as Workflow | null,
  isDirty: false,
  fetchWorkflowList: vi.fn(),
  loadFromTemplate: vi.fn(),
  deleteWorkflowById: vi.fn(),
  resetWorkflow: vi.fn(),
};

let mockStoreState = { ...mockStoreDefaults };

vi.mock("../stores/workflowStore", () => ({
  useWorkflowStore: Object.assign(
    (selector?: (state: typeof mockStoreState) => unknown) => {
      if (typeof selector === "function") {
        return selector(mockStoreState);
      }
      return mockStoreState;
    },
    {
      getState: () => mockStoreState,
    },
  ),
}));

/** Mock toast. */
const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("../lib/toast", () => ({ toast: mockToast }));

import { WorkflowBrowserPanel } from "../components/canvas/WorkflowBrowserPanel";

describe("WorkflowBrowserPanel", () => {
  const defaultProps = {
    open: true,
    onClose: vi.fn(),
    onNavigate: vi.fn(),
  };

  beforeEach(() => {
    mockStoreState = {
      ...mockStoreDefaults,
      fetchWorkflowList: vi.fn().mockImplementation((isTemplate: boolean) => {
        return Promise.resolve(isTemplate ? mockTemplates : mockWorkflows);
      }),
      loadFromTemplate: vi.fn(),
      deleteWorkflowById: vi.fn().mockResolvedValue(undefined),
      resetWorkflow: vi.fn(),
    };
    defaultProps.onClose = vi.fn();
    defaultProps.onNavigate = vi.fn();
    mockToast.success.mockClear();
    mockToast.error.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders nothing when open is false", () => {
    render(
      <WorkflowBrowserPanel open={false} onClose={vi.fn()} onNavigate={vi.fn()} />,
    );
    expect(screen.queryByTestId("workflow-browser-panel")).toBeNull();
  });

  it("renders panel with tabs when open is true", async () => {
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByTestId("workflow-browser-panel")).toBeTruthy();
    });
    expect(screen.getByTestId("tab-workflows")).toBeTruthy();
    expect(screen.getByTestId("tab-templates")).toBeTruthy();
  });

  it("displays workflows in Workflows tab", async () => {
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      const items = screen.getAllByTestId("wf-list-item");
      expect(items).toHaveLength(2);
    });
    expect(screen.getByText("My Workflow")).toBeTruthy();
    expect(screen.getByText("Second Workflow")).toBeTruthy();
  });

  it("displays empty state when no workflows", async () => {
    mockStoreState.fetchWorkflowList = vi.fn().mockResolvedValue([]);
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByText("No saved workflows yet")).toBeTruthy();
    });
  });

  it("switches to Templates tab and shows templates", async () => {
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-list-item")).toHaveLength(2);
    });

    fireEvent.click(screen.getByTestId("tab-templates"));

    await waitFor(() => {
      const items = screen.getAllByTestId("wf-list-item");
      expect(items).toHaveLength(1);
    });
    expect(screen.getByText("Template A")).toBeTruthy();
  });

  it("clicking Open calls onNavigate with workflow ID", async () => {
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-item-open")).toHaveLength(2);
    });

    const openBtns = screen.getAllByTestId("wf-item-open");
    fireEvent.click(openBtns[0]);

    expect(defaultProps.onNavigate).toHaveBeenCalledWith("wf-1");
  });

  it("clicking Open shows unsaved-changes confirm when dirty", async () => {
    mockStoreState.isDirty = true;

    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-item-open")).toHaveLength(2);
    });

    const openBtns = screen.getAllByTestId("wf-item-open");
    fireEvent.click(openBtns[0]);

    expect(screen.getByTestId("confirm-dialog")).toBeDefined();
    expect(defaultProps.onNavigate).not.toHaveBeenCalled();
  });

  it("clicking delete shows confirmation and removes item", async () => {
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-item-delete")).toHaveLength(2);
    });

    const deleteBtns = screen.getAllByTestId("wf-item-delete");
    fireEvent.click(deleteBtns[0]);

    // ConfirmDialog should appear
    await waitFor(() => {
      expect(screen.getByTestId("confirm-dialog")).toBeDefined();
    });

    // Confirm the deletion
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    await waitFor(() => {
      expect(mockStoreState.deleteWorkflowById).toHaveBeenCalledWith("wf-1");
    });
    expect(mockToast.success).toHaveBeenCalled();
  });

  it("deleting the currently loaded workflow navigates to /canvas", async () => {
    mockStoreState.currentWorkflow = mockWorkflows[0];
    // After deleteWorkflowById, the store resets currentWorkflow to null
    mockStoreState.deleteWorkflowById = vi.fn().mockImplementation(async () => {
      mockStoreState.currentWorkflow = null;
    });

    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-item-delete")).toHaveLength(2);
    });

    const deleteBtns = screen.getAllByTestId("wf-item-delete");
    fireEvent.click(deleteBtns[0]);

    // Confirm the deletion dialog
    await waitFor(() => {
      expect(screen.getByTestId("confirm-dialog")).toBeDefined();
    });
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    await waitFor(() => {
      expect(defaultProps.onNavigate).toHaveBeenCalledWith("");
    });
  });

  it("delete with 409 conflict shows error toast", async () => {
    mockStoreState.deleteWorkflowById = vi.fn().mockRejectedValue(
      new Error("409 conflict: workflow has an active run"),
    );

    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-item-delete")).toHaveLength(2);
    });

    const deleteBtns = screen.getAllByTestId("wf-item-delete");
    fireEvent.click(deleteBtns[0]);

    // Confirm the deletion dialog
    await waitFor(() => {
      expect(screen.getByTestId("confirm-dialog")).toBeDefined();
    });
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalled();
    });
  });

  it("clicking Use Template calls loadFromTemplate", async () => {
    render(<WorkflowBrowserPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId("wf-list-item")).toHaveLength(2);
    });

    fireEvent.click(screen.getByTestId("tab-templates"));

    await waitFor(() => {
      expect(screen.getAllByTestId("wf-item-open")).toHaveLength(1);
    });

    const useBtn = screen.getByTestId("wf-item-open");
    fireEvent.click(useBtn);

    expect(mockStoreState.loadFromTemplate).toHaveBeenCalledWith(mockTemplates[0]);
    expect(defaultProps.onNavigate).toHaveBeenCalledWith("");
  });
});
