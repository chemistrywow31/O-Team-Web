import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock fetch globally before imports
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

import { fetchWorkspaceTree, fetchWorkspaceFile } from "../lib/workspace-api";

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("fetchWorkspaceTree", () => {
  it("calls GET /api/v1/runs/{runId}/workspace and returns tree array", async () => {
    const mockTree = [
      { name: "src", path: "src", type: "directory", children: [] },
      { name: "README.md", path: "README.md", type: "file", size: 1024 },
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ tree: mockTree }),
    });

    const result = await fetchWorkspaceTree("run-001");

    expect(mockFetch).toHaveBeenCalledWith("/api/v1/runs/run-001/workspace");
    expect(result).toEqual(mockTree);
  });

  it("throws ApiError on non-2xx response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: "RUN_NOT_FOUND", message: "Run not found" }),
    });

    await expect(fetchWorkspaceTree("bad-id")).rejects.toThrow("Run not found");
  });
});

describe("fetchWorkspaceFile", () => {
  it("calls GET /api/v1/runs/{runId}/workspace/file?path={filePath} and returns WorkspaceFileResponse", async () => {
    const mockResponse = {
      path: "src/index.ts",
      mimeType: "text/typescript",
      encoding: "utf8" as const,
      content: "console.log('hello');",
      size: 21,
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });

    const result = await fetchWorkspaceFile("run-001", "src/index.ts");

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/v1/runs/run-001/workspace/file?path=src%2Findex.ts"
    );
    expect(result).toEqual(mockResponse);
  });

  it("encodes special characters in file path", async () => {
    const mockResponse = {
      path: "logs/my file (1).log",
      mimeType: "text/plain",
      encoding: "utf8" as const,
      content: "log content",
      size: 11,
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });

    await fetchWorkspaceFile("run-001", "logs/my file (1).log");

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/v1/runs/run-001/workspace/file?path=logs%2Fmy%20file%20(1).log"
    );
  });

  it("returns truncated response with originalSize when file is truncated", async () => {
    const mockResponse = {
      path: "big-file.bin",
      mimeType: "application/octet-stream",
      encoding: "base64" as const,
      content: "AAAA",
      size: 51200,
      truncated: true,
      originalSize: 10485760,
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    });

    const result = await fetchWorkspaceFile("run-001", "big-file.bin");

    expect(result.truncated).toBe(true);
    expect(result.originalSize).toBe(10485760);
  });
});
