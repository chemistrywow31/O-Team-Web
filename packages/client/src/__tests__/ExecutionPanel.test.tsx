import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import type { Run, Workflow } from "@o-team/shared";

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
const mockRun = {
  _id: "r-1",
  runId: "2026-03-23-001",
  workflowId: "wf-1",
  workflowSnapshot: mockWorkflow,
  state: "RUNNING",
  workspaceRoot: "/tmp/runs/2026-03-23-001",
  taskName: "test-task",
  nodes: [
    {
      id: "node-1",
      teamId: "team-1",
      teamSlug: "my-team",
      label: "My Team",
      state: "RUNNING",
      autoProceed: false,
      command: "echo hello",
      workingDir: "/tmp",
      timeoutSeconds: 300,
      log: {
        rawLogPath: "",
        cleanLogPath: "",
        exitCode: null,
        startedAt: new Date(),
        finishedAt: null,
      },
    },
  ],
  currentNodeIndex: 0,
  startedAt: new Date(),
  finishedAt: null,
  createdAt: new Date(),
} as Run;

/** Mock runStore state. */
const mockRunStoreDefaults = {
  activeRun: null as Run | null,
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

/** Mock uiStore state. */
const mockUIStoreDefaults = {
  activeTab: "chat" as "chat" | "preview",
  setActiveTab: vi.fn(),
  executionPanelHeight: 40,
  selectedNodeId: "node-1" as string | null,
  setExecutionPanelHeight: vi.fn(),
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

/** Mock socket-client. */
vi.mock("../lib/socket-client", () => ({
  socket: {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    connected: false,
    connect: vi.fn(),
  },
  connectSocket: vi.fn(),
}));

// Mock workspace-api (required by WorkspaceViewer imported via ExecutionPanel)
vi.mock("../lib/workspace-api", () => ({
  fetchWorkspaceTree: vi.fn().mockResolvedValue([]),
  fetchDirectoryTree: vi.fn().mockResolvedValue([]),
  fetchWorkspaceFile: vi.fn().mockResolvedValue({
    path: "",
    mimeType: "text/plain",
    encoding: "utf8",
    content: "",
    size: 0,
  }),
  fetchFileContent: vi.fn().mockResolvedValue({
    path: "",
    mimeType: "text/plain",
    encoding: "utf8",
    content: "",
    size: 0,
  }),
}));

// Mock react-markdown (heavy dependency pulled in via FilePreview -> MarkdownRenderer)
vi.mock("react-markdown", () => ({
  default: ({ children }: { children: string }) => <div>{children}</div>,
}));

vi.mock("remark-gfm", () => ({
  default: {},
}));

// Mock react-syntax-highlighter (ESM compatibility issue in test environment)
vi.mock("react-syntax-highlighter", () => ({
  Prism: ({ children }: { children: string }) => <pre>{children}</pre>,
}));

vi.mock("react-syntax-highlighter/dist/esm/styles/prism", () => ({
  vscDarkPlus: {},
}));

// Mock react-pdf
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

// Mock runs-api (required by useRunSocket)
vi.mock("../lib/runs-api", () => ({
  fetchRun: vi.fn(),
  fetchNodeLog: vi.fn(),
  createRun: vi.fn(),
  approveNode: vi.fn(),
  rerunNode: vi.fn(),
  cancelRun: vi.fn(),
}));

// Mock chat-api
vi.mock("../lib/chat-api", () => ({
  sendChatMessage: vi.fn(),
  sendFollowUpPrompt: vi.fn(),
}));

import { ExecutionPanel } from "../components/execution/ExecutionPanel";

describe("ExecutionPanel", () => {
  beforeEach(() => {
    mockRunStoreState = { ...mockRunStoreDefaults };
    mockUIStoreState = {
      ...mockUIStoreDefaults,
      setActiveTab: vi.fn(),
      setExecutionPanelHeight: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("not rendered when activeRun is null", () => {
    mockRunStoreState.activeRun = null;

    render(<ExecutionPanel />);

    expect(screen.queryByTestId("execution-panel")).toBeNull();
  });

  it("rendered when activeRun exists", () => {
    mockRunStoreState.activeRun = mockRun;

    render(<ExecutionPanel />);

    expect(screen.getByTestId("execution-panel")).toBeTruthy();
  });

  it("Chat tab is active by default", () => {
    mockRunStoreState.activeRun = mockRun;
    mockUIStoreState.activeTab = "chat";

    render(<ExecutionPanel />);

    const chatTab = screen.getByTestId("tab-chat");
    expect(chatTab.className).toContain("execution-panel__tab--active");
  });

  it("tab bar shows Chat and Preview (no Terminal tab), preview enabled when node has workingDir", () => {
    mockRunStoreState.activeRun = mockRun;

    render(<ExecutionPanel />);

    const chatTab = screen.getByTestId("tab-chat");
    const previewTab = screen.getByTestId("tab-preview");

    expect(chatTab.hasAttribute("disabled")).toBe(false);
    // Preview tab is enabled because the selected node has a workingDir
    expect(previewTab.hasAttribute("disabled")).toBe(false);
    // Terminal tab no longer exists
    expect(screen.queryByTestId("tab-terminal")).toBeNull();
  });

  it("renders ChatTab when activeTab is chat and node is selected", () => {
    mockRunStoreState.activeRun = mockRun;
    mockUIStoreState.activeTab = "chat";

    render(<ExecutionPanel />);

    expect(screen.getByTestId("chat-tab")).toBeTruthy();
  });

  it("panel is rendered with default width", () => {
    mockRunStoreState.activeRun = mockRun;

    render(<ExecutionPanel />);

    const panel = screen.getByTestId("execution-panel");
    expect(panel.style.width).toBe("420px");
  });
});
