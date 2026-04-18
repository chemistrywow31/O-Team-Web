import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FileNode, WorkspaceFileResponse } from "@o-team/shared";

// Mock workspace-api module
const mockFetchWorkspaceTree = vi.fn();
const mockFetchWorkspaceFile = vi.fn();
vi.mock("../lib/workspace-api", () => ({
  fetchWorkspaceTree: (...args: unknown[]) => mockFetchWorkspaceTree(...args),
  fetchWorkspaceFile: (...args: unknown[]) => mockFetchWorkspaceFile(...args),
}));

// Mock react-markdown (heavy dependency)
vi.mock("react-markdown", () => ({
  default: ({ children }: { children: string }) => (
    <div data-testid="markdown-content">{children}</div>
  ),
}));

vi.mock("remark-gfm", () => ({
  default: {},
}));

// Mock react-syntax-highlighter
vi.mock("react-syntax-highlighter", () => ({
  Prism: ({ children }: { children: string }) => (
    <pre data-testid="syntax-highlighter">{children}</pre>
  ),
}));

vi.mock("react-syntax-highlighter/dist/esm/styles/prism", () => ({
  vscDarkPlus: {},
}));

// Mock react-pdf
vi.mock("react-pdf", () => ({
  Document: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Page: () => <div data-testid="pdf-page" />,
  pdfjs: {
    version: "4.0.0",
    GlobalWorkerOptions: { workerSrc: "" },
  },
}));

vi.mock("react-pdf/dist/Page/AnnotationLayer.css", () => ({}));
vi.mock("react-pdf/dist/Page/TextLayer.css", () => ({}));

import { WorkspaceViewer } from "../components/workspace/WorkspaceViewer";

const mockTree: FileNode[] = [
  {
    name: "src",
    path: "src",
    type: "directory",
    children: [
      { name: "index.ts", path: "src/index.ts", type: "file", size: 512 },
    ],
  },
  { name: "README.md", path: "README.md", type: "file", size: 1024 },
];

const mockFileResponse: WorkspaceFileResponse = {
  path: "README.md",
  mimeType: "text/markdown",
  encoding: "utf8",
  content: "# Hello",
  size: 7,
};

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("WorkspaceViewer", () => {
  it("renders FileTree with fetched tree data", async () => {
    mockFetchWorkspaceTree.mockResolvedValueOnce(mockTree);

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(screen.getByText("src")).toBeDefined();
      expect(screen.getByText("README.md")).toBeDefined();
    });
  });

  it("shows 'Select a file to preview' when no file selected", async () => {
    mockFetchWorkspaceTree.mockResolvedValueOnce(mockTree);

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(screen.getByText("Select a file to preview")).toBeDefined();
    });
  });

  it("shows 'No files in workspace yet' when tree is empty", async () => {
    mockFetchWorkspaceTree.mockResolvedValueOnce([]);

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(screen.getByText("No files in workspace yet")).toBeDefined();
    });
  });

  it("clicking a file shows FilePreview", async () => {
    const user = userEvent.setup();
    mockFetchWorkspaceTree.mockResolvedValueOnce(mockTree);
    mockFetchWorkspaceFile.mockResolvedValueOnce(mockFileResponse);

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(screen.getByText("README.md")).toBeDefined();
    });

    await user.click(screen.getByText("README.md"));

    // FilePreview should be rendered and fetch the file
    await waitFor(() => {
      expect(mockFetchWorkspaceFile).toHaveBeenCalledWith("run-001", "README.md");
    });
  });

  it("workspace:change CustomEvent with 'add' triggers tree re-fetch", async () => {
    mockFetchWorkspaceTree.mockResolvedValueOnce(mockTree);

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(mockFetchWorkspaceTree).toHaveBeenCalledTimes(1);
    });

    // Re-fetch returns updated tree
    mockFetchWorkspaceTree.mockResolvedValueOnce([
      ...mockTree,
      { name: "new-file.txt", path: "new-file.txt", type: "file" as const, size: 10 },
    ]);

    // Dispatch workspace:change event
    act(() => {
      window.dispatchEvent(
        new CustomEvent("workspace:change", {
          detail: { runId: "run-001", type: "add", path: "new-file.txt" },
        })
      );
    });

    await waitFor(() => {
      expect(mockFetchWorkspaceTree).toHaveBeenCalledTimes(2);
    });
  });

  it("workspace:change CustomEvent with 'change' on selected file triggers FilePreview refresh", async () => {
    const user = userEvent.setup();
    mockFetchWorkspaceTree.mockResolvedValueOnce(mockTree);
    mockFetchWorkspaceFile.mockResolvedValue(mockFileResponse);

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(screen.getByText("README.md")).toBeDefined();
    });

    // Select a file first
    await user.click(screen.getByText("README.md"));

    await waitFor(() => {
      expect(mockFetchWorkspaceFile).toHaveBeenCalledTimes(1);
    });

    // Dispatch change event for the selected file
    act(() => {
      window.dispatchEvent(
        new CustomEvent("workspace:change", {
          detail: { runId: "run-001", type: "change", path: "README.md" },
        })
      );
    });

    // FilePreview should re-fetch due to key change
    await waitFor(() => {
      expect(mockFetchWorkspaceFile).toHaveBeenCalledTimes(2);
    });
  });

  it("shows error message when tree fetch fails", async () => {
    mockFetchWorkspaceTree.mockRejectedValueOnce(new Error("Network error"));

    render(<WorkspaceViewer runId="run-001" />);

    await waitFor(() => {
      expect(screen.getByText("Network error")).toBeDefined();
    });
  });
});
