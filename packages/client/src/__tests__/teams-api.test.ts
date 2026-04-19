import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/api-client", () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPostMultipart: vi.fn(),
  apiDelete: vi.fn(),
  ApiError: class ApiError extends Error {
    constructor(
      public code: string,
      message: string,
      public status: number,
      public details?: unknown
    ) {
      super(message);
      this.name = "ApiError";
    }
  },
}));

import { apiGet, apiPost, apiPostMultipart, apiDelete } from "../lib/api-client";
import {
  fetchTeams,
  fetchTeamDetail,
  uploadTeamZip,
  importTeamGit,
  importTeamLocal,
  isBatchImportResponse,
  deleteTeam,
} from "../lib/teams-api";
import type { Team } from "@o-team/shared";

const mockApiGet = vi.mocked(apiGet);
const mockApiPost = vi.mocked(apiPost);
const mockApiPostMultipart = vi.mocked(apiPostMultipart);
const mockApiDelete = vi.mocked(apiDelete);

const mockTeam: Team = {
  _id: "abc123",
  name: "Test Team",
  slug: "test-team",
  source: "zip",
  sourceMeta: { originalName: "test.zip" },
  fsPath: "/data/teams/test-team",
  claudeMdPreview: "# Test",
  agentCount: 3,
  entrySkill: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchTeams", () => {
  it("calls GET /api/v1/teams and returns teams array", async () => {
    mockApiGet.mockResolvedValue({ teams: [mockTeam] });

    const result = await fetchTeams();

    expect(mockApiGet).toHaveBeenCalledWith("/teams");
    expect(result).toEqual([mockTeam]);
  });
});

describe("fetchTeamDetail", () => {
  it("calls GET /api/v1/teams/{id} and returns team with claudeMdFull", async () => {
    const detailTeam = { ...mockTeam, claudeMdFull: "# Full CLAUDE.md content" };
    mockApiGet.mockResolvedValue({ team: detailTeam });

    const result = await fetchTeamDetail("abc123");

    expect(mockApiGet).toHaveBeenCalledWith("/teams/abc123");
    expect(result).toEqual(detailTeam);
    expect(result.claudeMdFull).toBe("# Full CLAUDE.md content");
  });
});

describe("uploadTeamZip", () => {
  it("sends multipart FormData with file and source fields", async () => {
    mockApiPostMultipart.mockResolvedValue({ team: mockTeam });
    const file = new File(["content"], "test.zip", { type: "application/zip" });

    const result = await uploadTeamZip(file, "My Team");

    expect(mockApiPostMultipart).toHaveBeenCalledWith("/teams", expect.any(FormData));

    const calledFormData = mockApiPostMultipart.mock.calls[0][1] as FormData;
    expect(calledFormData.get("file")).toBe(file);
    expect(calledFormData.get("source")).toBe("zip");
    expect(calledFormData.get("name")).toBe("My Team");
    expect(result).toEqual(mockTeam);
  });

  it("omits name field when not provided", async () => {
    mockApiPostMultipart.mockResolvedValue({ team: mockTeam });
    const file = new File(["content"], "test.zip", { type: "application/zip" });

    await uploadTeamZip(file);

    const calledFormData = mockApiPostMultipart.mock.calls[0][1] as FormData;
    expect(calledFormData.get("name")).toBeNull();
  });
});

describe("importTeamGit", () => {
  it("sends JSON { source: 'git', gitUrl, name }", async () => {
    mockApiPost.mockResolvedValue({ team: mockTeam });

    const result = await importTeamGit("https://github.com/example/repo.git", "Git Team");

    expect(mockApiPost).toHaveBeenCalledWith("/teams", {
      source: "git",
      gitUrl: "https://github.com/example/repo.git",
      name: "Git Team",
    });
    expect(result).toEqual(mockTeam);
  });
});

describe("importTeamLocal", () => {
  it("returns single team response when path has CLAUDE.md", async () => {
    mockApiPost.mockResolvedValue({ team: mockTeam });

    const result = await importTeamLocal("/path/to/team", "Local Team");

    expect(mockApiPost).toHaveBeenCalledWith("/teams", {
      source: "local",
      localPath: "/path/to/team",
      name: "Local Team",
    });
    expect(result).toEqual({ team: mockTeam });
    expect(isBatchImportResponse(result)).toBe(false);
  });

  it("returns batch response when auto-detected multi-folder", async () => {
    const batchResponse = {
      imported: [mockTeam],
      errors: [{ name: "bad-dir", error: "no CLAUDE.md" }],
    };
    mockApiPost.mockResolvedValue(batchResponse);

    const result = await importTeamLocal("/parent/dir");

    expect(mockApiPost).toHaveBeenCalledWith("/teams", {
      source: "local",
      localPath: "/parent/dir",
      name: undefined,
    });
    expect(result).toEqual(batchResponse);
    expect(isBatchImportResponse(result)).toBe(true);
  });
});

describe("deleteTeam", () => {
  it("calls DELETE /api/v1/teams/{id}", async () => {
    mockApiDelete.mockResolvedValue(undefined);

    await deleteTeam("abc123");

    expect(mockApiDelete).toHaveBeenCalledWith("/teams/abc123");
  });
});
