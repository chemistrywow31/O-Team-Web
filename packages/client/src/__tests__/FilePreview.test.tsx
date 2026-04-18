import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { WorkspaceFileResponse } from "@o-team/shared";

// Mock workspace-api module
const mockFetchWorkspaceFile = vi.fn();
vi.mock("../lib/workspace-api", () => ({
  fetchWorkspaceFile: (...args: unknown[]) => mockFetchWorkspaceFile(...args),
}));

// Mock react-markdown (heavy dependency)
vi.mock("react-markdown", () => ({
  default: ({ children }: { children: string }) => (
    <div data-testid="markdown-content">{children}</div>
  ),
}));

// Mock remark-gfm
vi.mock("remark-gfm", () => ({
  default: {},
}));

// Mock react-syntax-highlighter
vi.mock("react-syntax-highlighter", () => ({
  Prism: ({ children, language }: { children: string; language: string }) => (
    <pre data-testid="syntax-highlighter" data-language={language}>
      {children}
    </pre>
  ),
}));

vi.mock("react-syntax-highlighter/dist/esm/styles/prism", () => ({
  vscDarkPlus: {},
}));

import { FilePreview } from "../components/workspace/FilePreview";

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

function makeResponse(overrides: Partial<WorkspaceFileResponse>): WorkspaceFileResponse {
  return {
    path: "test.txt",
    mimeType: "text/plain",
    encoding: "utf8",
    content: "test content",
    size: 12,
    ...overrides,
  };
}

describe("FilePreview", () => {
  it("renders loading state initially", () => {
    mockFetchWorkspaceFile.mockReturnValue(new Promise(() => {})); // never resolves

    render(<FilePreview runId="run-001" filePath="test.txt" fileName="test.txt" />);

    expect(screen.getByText(/loading/i)).toBeDefined();
  });

  it("renders MarkdownRenderer for .md file", async () => {
    const response = makeResponse({
      path: "report.md",
      mimeType: "text/markdown",
      content: "# Hello World",
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(<FilePreview runId="run-001" filePath="report.md" fileName="report.md" />);

    await waitFor(() => {
      expect(screen.getByTestId("markdown-content")).toBeDefined();
    });
  });

  it("renders CodeRenderer for .ts file", async () => {
    const response = makeResponse({
      path: "index.ts",
      mimeType: "text/typescript",
      content: "const x = 1;",
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(<FilePreview runId="run-001" filePath="index.ts" fileName="index.ts" />);

    await waitFor(() => {
      expect(screen.getByTestId("syntax-highlighter")).toBeDefined();
    });
  });

  it("renders TextRenderer for .log file", async () => {
    const response = makeResponse({
      path: "output.log",
      mimeType: "text/plain",
      content: "2026-03-23 INFO: started",
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(<FilePreview runId="run-001" filePath="output.log" fileName="output.log" />);

    await waitFor(() => {
      const pre = document.querySelector(".text-renderer");
      expect(pre).toBeDefined();
      expect(pre?.textContent).toContain("2026-03-23 INFO: started");
    });
  });

  it("renders BinaryRenderer for .zip file with base64 encoding", async () => {
    const response = makeResponse({
      path: "archive.zip",
      mimeType: "application/zip",
      encoding: "base64",
      content: "UEsDBBQAAAA=",
      size: 2048,
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(<FilePreview runId="run-001" filePath="archive.zip" fileName="archive.zip" />);

    await waitFor(() => {
      const downloadBtn = screen.getByRole("button", { name: /download/i });
      expect(downloadBtn).toBeDefined();
    });
  });

  it("shows truncation warning when truncated is true", async () => {
    const response = makeResponse({
      path: "big.txt",
      mimeType: "text/plain",
      content: "partial content...",
      size: 51200,
      truncated: true,
      originalSize: 10485760,
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(<FilePreview runId="run-001" filePath="big.txt" fileName="big.txt" />);

    await waitFor(() => {
      const warning = document.querySelector(".file-preview__truncation-warning");
      expect(warning).toBeDefined();
      expect(warning?.textContent).toContain("10.0 MB");
    });
  });

  it("shows error state and retry button on API failure", async () => {
    mockFetchWorkspaceFile.mockRejectedValueOnce(new Error("Network error"));

    render(<FilePreview runId="run-001" filePath="test.txt" fileName="test.txt" />);

    await waitFor(() => {
      expect(screen.getByText(/error/i)).toBeDefined();
      expect(screen.getByRole("button", { name: /retry/i })).toBeDefined();
    });
  });

  it("clicking retry re-fetches the file", async () => {
    const user = userEvent.setup();

    // First call fails
    mockFetchWorkspaceFile.mockRejectedValueOnce(new Error("Network error"));

    render(<FilePreview runId="run-001" filePath="test.txt" fileName="test.txt" />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /retry/i })).toBeDefined();
    });

    // Second call succeeds
    const response = makeResponse({ content: "recovered" });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    await user.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockFetchWorkspaceFile).toHaveBeenCalledTimes(2);
    });
  });

  it("falls back to TextRenderer for unknown extension with utf8 encoding", async () => {
    const response = makeResponse({
      path: "data.custom",
      mimeType: "application/octet-stream",
      encoding: "utf8",
      content: "custom file content",
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(
      <FilePreview runId="run-001" filePath="data.custom" fileName="data.custom" />
    );

    await waitFor(() => {
      const pre = document.querySelector(".text-renderer");
      expect(pre).toBeDefined();
      expect(pre?.textContent).toContain("custom file content");
    });
  });

  it("falls back to BinaryRenderer for unknown extension with base64 encoding", async () => {
    const response = makeResponse({
      path: "data.unknown",
      mimeType: "application/octet-stream",
      encoding: "base64",
      content: "AAAA",
      size: 4096,
    });
    mockFetchWorkspaceFile.mockResolvedValueOnce(response);

    render(
      <FilePreview runId="run-001" filePath="data.unknown" fileName="data.unknown" />
    );

    await waitFor(() => {
      const downloadBtn = screen.getByRole("button", { name: /download/i });
      expect(downloadBtn).toBeDefined();
    });
  });
});
