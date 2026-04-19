import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Team } from "@o-team/shared";

vi.mock("../lib/teams-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/teams-api")>();
  return {
    fetchTeams: vi.fn(),
    fetchTeamDetail: vi.fn(),
    uploadTeamZip: vi.fn(),
    importTeamGit: vi.fn(),
    importTeamLocal: vi.fn(),
    deleteTeam: vi.fn(),
    batchImportLocal: vi.fn(),
    batchUploadZips: vi.fn(),
    // Keep the real type guard
    isBatchImportResponse: actual.isBatchImportResponse,
  };
});

import * as teamsApi from "../lib/teams-api";
import { useTeamStore } from "../stores/teamStore";

const mockFetchTeams = vi.mocked(teamsApi.fetchTeams);
const mockFetchTeamDetail = vi.mocked(teamsApi.fetchTeamDetail);
const mockUploadTeamZip = vi.mocked(teamsApi.uploadTeamZip);
const mockDeleteTeam = vi.mocked(teamsApi.deleteTeam);
const mockImportTeamGit = vi.mocked(teamsApi.importTeamGit);
const mockImportTeamLocal = vi.mocked(teamsApi.importTeamLocal);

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

const mockTeam2: Team = {
  _id: "def456",
  name: "Second Team",
  slug: "second-team",
  source: "git",
  sourceMeta: { gitUrl: "https://example.com/repo.git" },
  fsPath: "/data/teams/second-team",
  claudeMdPreview: "# Second",
  agentCount: 2,
  entrySkill: null,
  createdAt: new Date("2026-01-02"),
  updatedAt: new Date("2026-01-02"),
};

beforeEach(() => {
  vi.clearAllMocks();
  useTeamStore.setState({
    teams: [],
    selectedTeamId: null,
    selectedTeam: null,
    isLoading: false,
    error: null,
  });
});

describe("fetchTeams", () => {
  it("sets isLoading=true, then updates teams array, then isLoading=false", async () => {
    mockFetchTeams.mockResolvedValue([mockTeam, mockTeam2]);

    const promise = useTeamStore.getState().fetchTeams();

    // isLoading should be true immediately (sync portion)
    expect(useTeamStore.getState().isLoading).toBe(true);
    expect(useTeamStore.getState().error).toBeNull();

    await promise;

    expect(useTeamStore.getState().teams).toEqual([mockTeam, mockTeam2]);
    expect(useTeamStore.getState().isLoading).toBe(false);
    expect(useTeamStore.getState().error).toBeNull();
  });

  it("on error sets error message and isLoading=false", async () => {
    mockFetchTeams.mockRejectedValue(new Error("Network error"));

    await useTeamStore.getState().fetchTeams();

    expect(useTeamStore.getState().error).toBe("Network error");
    expect(useTeamStore.getState().isLoading).toBe(false);
    expect(useTeamStore.getState().teams).toEqual([]);
  });
});

describe("uploadTeam", () => {
  it("calls API, then calls fetchTeams to refresh list", async () => {
    const file = new File(["content"], "test.zip", { type: "application/zip" });
    mockUploadTeamZip.mockResolvedValue(mockTeam);
    mockFetchTeams.mockResolvedValue([mockTeam]);

    await useTeamStore.getState().uploadTeam("zip", file, "Test Team");

    expect(mockUploadTeamZip).toHaveBeenCalledWith(file, "Test Team");
    expect(mockFetchTeams).toHaveBeenCalled();
    expect(useTeamStore.getState().teams).toEqual([mockTeam]);
    expect(useTeamStore.getState().isLoading).toBe(false);
  });

  it("on error sets error message", async () => {
    const file = new File(["content"], "test.zip", { type: "application/zip" });
    mockUploadTeamZip.mockRejectedValue(new Error("Upload failed"));

    await expect(useTeamStore.getState().uploadTeam("zip", file)).rejects.toThrow(
      "Upload failed"
    );

    expect(useTeamStore.getState().error).toBe("Upload failed");
    expect(useTeamStore.getState().isLoading).toBe(false);
  });
});

describe("importTeam", () => {
  it("calls importTeamGit for git source and refreshes list", async () => {
    mockImportTeamGit.mockResolvedValue(mockTeam);
    mockFetchTeams.mockResolvedValue([mockTeam]);

    await useTeamStore
      .getState()
      .importTeam("git", { gitUrl: "https://example.com/repo.git", name: "Git Team" });

    expect(mockImportTeamGit).toHaveBeenCalledWith("https://example.com/repo.git", "Git Team");
    expect(mockFetchTeams).toHaveBeenCalled();
  });

  it("calls importTeamLocal for local source (single team) and returns null", async () => {
    // Server returns single team response
    mockImportTeamLocal.mockResolvedValue({ team: mockTeam });
    mockFetchTeams.mockResolvedValue([mockTeam]);

    const result = await useTeamStore
      .getState()
      .importTeam("local", { localPath: "/path/to/team", name: "Local Team" });

    expect(mockImportTeamLocal).toHaveBeenCalledWith("/path/to/team", "Local Team");
    expect(mockFetchTeams).toHaveBeenCalled();
    expect(result).toBeNull();
  });

  it("returns BatchResult when local path auto-detects multi-folder", async () => {
    // Server returns batch response (auto-detected multi-folder)
    mockImportTeamLocal.mockResolvedValue({
      imported: [mockTeam, mockTeam2],
      errors: [{ name: "bad-dir", error: "Directory does not contain CLAUDE.md" }],
    });
    mockFetchTeams.mockResolvedValue([mockTeam, mockTeam2]);

    const result = await useTeamStore
      .getState()
      .importTeam("local", { localPath: "/parent/dir" });

    expect(mockImportTeamLocal).toHaveBeenCalledWith("/parent/dir", undefined);
    expect(mockFetchTeams).toHaveBeenCalled();
    expect(result).toEqual({
      importedCount: 2,
      errorCount: 1,
      errors: [{ name: "bad-dir", error: "Directory does not contain CLAUDE.md" }],
    });
  });
});

describe("selectTeam", () => {
  it("sets selectedTeamId and fetches team detail with claudeMdFull", async () => {
    const detailTeam = { ...mockTeam, claudeMdFull: "# Full CLAUDE.md" };
    mockFetchTeamDetail.mockResolvedValue(detailTeam);

    await useTeamStore.getState().selectTeam("abc123");

    expect(useTeamStore.getState().selectedTeamId).toBe("abc123");
    expect(useTeamStore.getState().selectedTeam).toEqual(detailTeam);
    expect(useTeamStore.getState().isLoading).toBe(false);
    expect(mockFetchTeamDetail).toHaveBeenCalledWith("abc123");
  });

  it("clears selectedTeamId and selectedTeam when called with null", async () => {
    // First set some selection
    useTeamStore.setState({
      selectedTeamId: "abc123",
      selectedTeam: { ...mockTeam, claudeMdFull: "# Full" },
    });

    await useTeamStore.getState().selectTeam(null);

    expect(useTeamStore.getState().selectedTeamId).toBeNull();
    expect(useTeamStore.getState().selectedTeam).toBeNull();
  });

  it("on error clears selectedTeamId and sets error", async () => {
    mockFetchTeamDetail.mockRejectedValue(new Error("Not found"));

    await useTeamStore.getState().selectTeam("bad-id");

    expect(useTeamStore.getState().error).toBe("Not found");
    expect(useTeamStore.getState().selectedTeamId).toBeNull();
    expect(useTeamStore.getState().isLoading).toBe(false);
  });
});

describe("deleteTeam", () => {
  it("calls API, removes team from teams array, clears selectedTeam if it was deleted", async () => {
    mockDeleteTeam.mockResolvedValue(undefined);
    useTeamStore.setState({
      teams: [mockTeam, mockTeam2],
      selectedTeamId: "abc123",
      selectedTeam: { ...mockTeam, claudeMdFull: "# Full" },
    });

    await useTeamStore.getState().deleteTeam("abc123");

    expect(mockDeleteTeam).toHaveBeenCalledWith("abc123");
    expect(useTeamStore.getState().teams).toEqual([mockTeam2]);
    expect(useTeamStore.getState().selectedTeamId).toBeNull();
    expect(useTeamStore.getState().selectedTeam).toBeNull();
    expect(useTeamStore.getState().isLoading).toBe(false);
  });

  it("does not clear selectedTeam if a different team was deleted", async () => {
    mockDeleteTeam.mockResolvedValue(undefined);
    useTeamStore.setState({
      teams: [mockTeam, mockTeam2],
      selectedTeamId: "abc123",
      selectedTeam: { ...mockTeam, claudeMdFull: "# Full" },
    });

    await useTeamStore.getState().deleteTeam("def456");

    expect(useTeamStore.getState().teams).toEqual([mockTeam]);
    expect(useTeamStore.getState().selectedTeamId).toBe("abc123");
    expect(useTeamStore.getState().selectedTeam).toEqual({ ...mockTeam, claudeMdFull: "# Full" });
  });

  it("on error sets error message", async () => {
    mockDeleteTeam.mockRejectedValue(new Error("Cannot delete"));

    await useTeamStore.getState().deleteTeam("abc123");

    expect(useTeamStore.getState().error).toBe("Cannot delete");
    expect(useTeamStore.getState().isLoading).toBe(false);
  });
});

describe("clearError", () => {
  it("resets error to null", () => {
    useTeamStore.setState({ error: "Some error" });

    useTeamStore.getState().clearError();

    expect(useTeamStore.getState().error).toBeNull();
  });
});
