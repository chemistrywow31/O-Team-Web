import "./i18n-test-helper";
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Mock heavy dependencies pulled in via ExecutionPanel -> WorkspaceViewer -> renderers chain
vi.mock("react-markdown", () => ({
  default: ({ children }: { children: string }) => <div>{children}</div>,
}));

vi.mock("remark-gfm", () => ({
  default: {},
}));

vi.mock("react-syntax-highlighter", () => ({
  Prism: ({ children }: { children: string }) => <pre>{children}</pre>,
}));

vi.mock("react-syntax-highlighter/dist/esm/styles/prism", () => ({
  vscDarkPlus: {},
}));

vi.mock("react-pdf", () => ({
  Document: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Page: () => <div />,
  pdfjs: {
    version: "4.0.0",
    GlobalWorkerOptions: { workerSrc: "" },
  },
}));

vi.mock("react-pdf/dist/Page/AnnotationLayer.css", () => ({}));
vi.mock("react-pdf/dist/Page/TextLayer.css", () => ({}));

vi.mock("xterm", () => {
  const MockTerminal = vi.fn().mockImplementation(() => ({
    open: vi.fn(),
    write: vi.fn(),
    clear: vi.fn(),
    dispose: vi.fn(),
    loadAddon: vi.fn(),
  }));
  return { Terminal: MockTerminal };
});

vi.mock("xterm-addon-fit", () => {
  const MockFitAddon = vi.fn().mockImplementation(() => ({
    fit: vi.fn(),
  }));
  return { FitAddon: MockFitAddon };
});

vi.mock("xterm/css/xterm.css", () => ({}));

vi.mock("../lib/socket-client", () => ({
  socket: {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    connected: false,
    connect: vi.fn(),
    io: { on: vi.fn() },
  },
  connectSocket: vi.fn(),
}));

vi.mock("../lib/workspace-api", () => ({
  fetchWorkspaceTree: vi.fn().mockResolvedValue([]),
  fetchWorkspaceFile: vi.fn().mockResolvedValue({
    path: "",
    mimeType: "text/plain",
    encoding: "utf8",
    content: "",
    size: 0,
  }),
}));

vi.mock("../lib/runs-api", () => ({
  fetchRun: vi.fn(),
  fetchNodeLog: vi.fn(),
  createRun: vi.fn(),
  approveNode: vi.fn(),
  rerunNode: vi.fn(),
  cancelRun: vi.fn(),
  fetchRuns: vi.fn().mockResolvedValue({ runs: [], total: 0 }),
  fetchDashboardRuns: vi.fn().mockResolvedValue({ runs: [] }),
}));

vi.mock("../lib/workflows-api", () => ({
  fetchWorkflows: vi.fn().mockResolvedValue([]),
  fetchWorkflow: vi.fn(),
  createWorkflow: vi.fn(),
  updateWorkflow: vi.fn(),
  deleteWorkflow: vi.fn(),
}));

vi.mock("../lib/teams-api", () => ({
  fetchTeams: vi.fn().mockResolvedValue([]),
  fetchTeamDetail: vi.fn(),
}));

vi.mock("../lib/onboarding-api", () => ({
  fetchOnboardingStatus: vi.fn().mockResolvedValue({ needsOnboarding: false }),
}));

import { App } from "../App";
import { useTeamStore } from "../stores/teamStore";
import { useWorkflowStore } from "../stores/workflowStore";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";

describe("App", () => {
  it("renders without crashing", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );
    expect(document.querySelector(".app-layout")).toBeTruthy();
  });

  it("renders TopNav element", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );
    expect(document.querySelector(".topnav")).toBeTruthy();
  });

  it("exposes primary nav destinations", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );
    // Smoke check that the new 3-destination top nav is wired up.
    expect(document.querySelector("[data-testid='nav-home']")).toBeTruthy();
    expect(document.querySelector("[data-testid='nav-workflow']")).toBeTruthy();
    expect(document.querySelector("[data-testid='nav-activity']")).toBeTruthy();
  });
});

describe("Stores", () => {
  it("teamStore has correct initial state", () => {
    const state = useTeamStore.getState();
    expect(state.teams).toEqual([]);
    expect(state.selectedTeamId).toBeNull();
  });

  it("workflowStore has correct initial state", () => {
    const state = useWorkflowStore.getState();
    expect(state.currentWorkflow).toBeNull();
    expect(state.isDirty).toBe(false);
  });

  it("runStore has correct initial state", () => {
    const state = useRunStore.getState();
    expect(state.activeRun).toBeNull();
    expect(state.runs).toEqual([]);
  });

  it("uiStore has correct initial state", () => {
    const state = useUIStore.getState();
    expect(state.selectedNodeId).toBeNull();
    expect(state.executionPanelHeight).toBe(40);
    expect(state.libraryPanelWidth).toBe(220);
    expect(state.activeTab).toBe("chat");
    expect(state.toasts).toEqual([]);
  });
});
