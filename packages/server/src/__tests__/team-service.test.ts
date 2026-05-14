import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/team.model.js", () => ({
  TeamModel: {
    find: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    create: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
}));

vi.mock("../utils/slug.js", () => ({
  generateUniqueSlug: vi.fn(),
}));

vi.mock("../utils/claude-md-parser.js", () => ({
  parseName: vi.fn(),
  parsePreview: vi.fn(),
  countAgents: vi.fn(),
}));

vi.mock("../services/zip-validator.js", () => ({
  validateZip: vi.fn(),
}));

vi.mock("../config.js", () => ({
  config: {
    dataRoot: "/test/data",
    uploadMaxMb: 100,
  },
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock("fs/promises", () => ({
  mkdir: vi.fn(),
  readFile: vi.fn(),
  readdir: vi.fn(),
  writeFile: vi.fn(),
  rm: vi.fn(),
  stat: vi.fn(),
  symlink: vi.fn(),
  unlink: vi.fn(),
  access: vi.fn(),
  rename: vi.fn(),
}));

vi.mock("adm-zip", () => {
  return {
    default: vi.fn(),
  };
});

vi.mock("simple-git", () => {
  const cloneFn = vi.fn();
  return {
    simpleGit: vi.fn(() => ({
      clone: cloneFn,
    })),
    _cloneFn: cloneFn,
  };
});

import { TeamModel } from "../models/team.model.js";
import { generateUniqueSlug } from "../utils/slug.js";
import { parseName, parsePreview, countAgents } from "../utils/claude-md-parser.js";
import { validateZip } from "../services/zip-validator.js";
import { TeamService, ServiceError } from "../services/team-service.js";
import * as fs from "fs/promises";
import AdmZip from "adm-zip";
import { logger } from "../logger.js";

const mockFind = TeamModel.find as ReturnType<typeof vi.fn>;
const mockFindById = TeamModel.findById as ReturnType<typeof vi.fn>;
const mockCreate = TeamModel.create as ReturnType<typeof vi.fn>;
const mockFindByIdAndDelete = TeamModel.findByIdAndDelete as ReturnType<typeof vi.fn>;
const mockGenerateUniqueSlug = generateUniqueSlug as ReturnType<typeof vi.fn>;
const mockParseName = parseName as ReturnType<typeof vi.fn>;
const mockParsePreview = parsePreview as ReturnType<typeof vi.fn>;
const mockCountAgents = countAgents as ReturnType<typeof vi.fn>;
const mockValidateZip = validateZip as ReturnType<typeof vi.fn>;
const mockMkdir = fs.mkdir as ReturnType<typeof vi.fn>;
const mockReadFile = fs.readFile as ReturnType<typeof vi.fn>;
const mockWriteFile = fs.writeFile as ReturnType<typeof vi.fn>;
const mockRm = fs.rm as ReturnType<typeof vi.fn>;
const mockStat = fs.stat as ReturnType<typeof vi.fn>;
const mockSymlink = fs.symlink as ReturnType<typeof vi.fn>;
const mockUnlink = fs.unlink as ReturnType<typeof vi.fn>;
const mockAccess = fs.access as ReturnType<typeof vi.fn>;
const mockRename = fs.rename as ReturnType<typeof vi.fn>;
const MockAdmZip = AdmZip as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ServiceError", () => {
  it("creates error with code, message and default status 400", () => {
    const err = new ServiceError("INVALID_ZIP", "Invalid zip file");
    expect(err.code).toBe("INVALID_ZIP");
    expect(err.message).toBe("Invalid zip file");
    expect(err.status).toBe(400);
    expect(err.name).toBe("ServiceError");
    expect(err).toBeInstanceOf(Error);
  });

  it("creates error with custom status", () => {
    const err = new ServiceError("TEAM_NOT_FOUND", "Team not found", 404);
    expect(err.status).toBe(404);
  });
});

describe("TeamService.createFromZip", () => {
  const fakeBuffer = Buffer.from("fake-zip");
  const fakeTeam = {
    _id: "abc123",
    name: "Test Team",
    slug: "test-team",
    source: "zip",
    sourceMeta: { originalName: "test.zip" },
    fsPath: "/test/data/teams/test-team",
    claudeMdPreview: "# Test Team",
    agentCount: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function setupValidZipMocks(): void {
    mockValidateZip.mockReturnValue({ valid: true, rootPrefix: "" });
    const mockEntries = [
      { entryName: "CLAUDE.md", isDirectory: false, getData: () => Buffer.from("# Test Team\nPreview content") },
      { entryName: "src/index.ts", isDirectory: false, getData: () => Buffer.from("code") },
    ];
    MockAdmZip.mockImplementation(() => ({
      getEntries: () => mockEntries,
    }));
    mockParseName.mockReturnValue("Test Team");
    mockParsePreview.mockReturnValue("# Test Team");
    mockGenerateUniqueSlug.mockResolvedValue("test-team");
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
    mockCountAgents.mockResolvedValue(3);
    mockCreate.mockResolvedValue(fakeTeam);
  }

  it("creates team from valid ZIP buffer", async () => {
    setupValidZipMocks();

    const result = await TeamService.createFromZip(fakeBuffer, "test.zip");

    expect(mockValidateZip).toHaveBeenCalledWith(fakeBuffer);
    expect(mockGenerateUniqueSlug).toHaveBeenCalledWith("Test Team");
    expect(mockMkdir).toHaveBeenCalled();
    expect(mockCreate).toHaveBeenCalled();
    expect(result).toEqual(fakeTeam);
  });

  it("uses custom name when provided instead of CLAUDE.md H1", async () => {
    setupValidZipMocks();

    await TeamService.createFromZip(fakeBuffer, "test.zip", "Custom Name");

    expect(mockGenerateUniqueSlug).toHaveBeenCalledWith("Custom Name");
  });

  it("throws INVALID_ZIP when validation fails", async () => {
    mockValidateZip.mockReturnValue({
      valid: false,
      error: "INVALID_ZIP",
      message: "CLAUDE.md not found",
    });

    await expect(TeamService.createFromZip(fakeBuffer, "test.zip")).rejects.toThrow(ServiceError);

    try {
      await TeamService.createFromZip(fakeBuffer, "test.zip");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("INVALID_ZIP");
    }
  });

  it("handles ZIP with single top-level directory (strips rootPrefix)", async () => {
    mockValidateZip.mockReturnValue({ valid: true, rootPrefix: "my-team/" });
    const mockEntries = [
      { entryName: "my-team/", isDirectory: true, getData: () => Buffer.from("") },
      {
        entryName: "my-team/CLAUDE.md",
        isDirectory: false,
        getData: () => Buffer.from("# Nested Team"),
      },
      { entryName: "my-team/src/index.ts", isDirectory: false, getData: () => Buffer.from("code") },
    ];
    MockAdmZip.mockImplementation(() => ({
      getEntries: () => mockEntries,
    }));
    mockParseName.mockReturnValue("Nested Team");
    mockParsePreview.mockReturnValue("# Nested Team");
    mockGenerateUniqueSlug.mockResolvedValue("nested-team");
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
    mockCountAgents.mockResolvedValue(0);
    mockCreate.mockResolvedValue({ ...fakeTeam, name: "Nested Team", slug: "nested-team" });

    const result = await TeamService.createFromZip(fakeBuffer, "my-team.zip");

    expect(result.name).toBe("Nested Team");
    expect(mockCreate).toHaveBeenCalled();
  });

  it("falls back to filename when CLAUDE.md has no H1", async () => {
    mockValidateZip.mockReturnValue({ valid: true, rootPrefix: "" });
    const mockEntries = [
      { entryName: "CLAUDE.md", isDirectory: false, getData: () => Buffer.from("No heading here") },
    ];
    MockAdmZip.mockImplementation(() => ({
      getEntries: () => mockEntries,
    }));
    mockParseName.mockReturnValue(null);
    mockParsePreview.mockReturnValue("No heading here");
    mockGenerateUniqueSlug.mockResolvedValue("test");
    mockMkdir.mockResolvedValue(undefined);
    mockWriteFile.mockResolvedValue(undefined);
    mockCountAgents.mockResolvedValue(0);
    mockCreate.mockResolvedValue({ ...fakeTeam, name: "test" });

    await TeamService.createFromZip(fakeBuffer, "test.zip");

    // Falls back to originalName minus ".zip"
    expect(mockGenerateUniqueSlug).toHaveBeenCalledWith("test");
  });
});

describe("TeamService.createFromGit", () => {
  it("creates team from valid HTTPS git URL", async () => {
    const { _cloneFn } = await vi.importMock<{ _cloneFn: ReturnType<typeof vi.fn> }>(
      "simple-git",
    );
    _cloneFn.mockResolvedValue(undefined);
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue("# Git Team\nSome content");
    mockParseName.mockReturnValue("Git Team");
    mockParsePreview.mockReturnValue("# Git Team");
    mockGenerateUniqueSlug.mockResolvedValue("git-team");
    mockRename.mockResolvedValue(undefined);
    mockCountAgents.mockResolvedValue(2);
    const fakeTeam = {
      _id: "git123",
      name: "Git Team",
      slug: "git-team",
      source: "git",
      sourceMeta: { gitUrl: "https://github.com/user/repo.git" },
      fsPath: "/test/data/teams/git-team",
      claudeMdPreview: "# Git Team",
      agentCount: 2,
    };
    mockCreate.mockResolvedValue(fakeTeam);

    const result = await TeamService.createFromGit("https://github.com/user/repo.git");

    expect(result.source).toBe("git");
    expect(result.slug).toBe("git-team");
    expect(mockCreate).toHaveBeenCalled();
  });

  it("throws GIT_CLONE_FAILED for non-HTTPS URLs", async () => {
    await expect(
      TeamService.createFromGit("git@github.com:user/repo.git"),
    ).rejects.toThrow(ServiceError);

    try {
      await TeamService.createFromGit("git@github.com:user/repo.git");
    } catch (e) {
      expect((e as ServiceError).code).toBe("GIT_CLONE_FAILED");
    }
  });

  it("throws GIT_CLONE_FAILED when cloned repo has no CLAUDE.md", async () => {
    const { _cloneFn } = await vi.importMock<{ _cloneFn: ReturnType<typeof vi.fn> }>(
      "simple-git",
    );
    _cloneFn.mockResolvedValue(undefined);
    mockAccess.mockRejectedValue(new Error("ENOENT"));
    mockRm.mockResolvedValue(undefined);

    await expect(
      TeamService.createFromGit("https://github.com/user/no-claude.git"),
    ).rejects.toThrow(ServiceError);

    try {
      await TeamService.createFromGit("https://github.com/user/no-claude.git");
    } catch (e) {
      expect((e as ServiceError).code).toBe("GIT_CLONE_FAILED");
      expect((e as ServiceError).message).toContain("CLAUDE.md");
    }
    // Verify cleanup happened
    expect(mockRm).toHaveBeenCalled();
  });
});

describe("TeamService.createFromLocal", () => {
  it("creates team from valid local directory with CLAUDE.md", async () => {
    mockStat.mockResolvedValue({ isDirectory: () => true });
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue("# Local Team\nContent");
    mockParseName.mockReturnValue("Local Team");
    mockParsePreview.mockReturnValue("# Local Team");
    mockGenerateUniqueSlug.mockResolvedValue("local-team");
    mockSymlink.mockResolvedValue(undefined);
    mockCountAgents.mockResolvedValue(1);
    const fakeTeam = {
      _id: "local123",
      name: "Local Team",
      slug: "local-team",
      source: "local",
      sourceMeta: { localPath: "/home/user/my-team" },
      fsPath: "/test/data/teams/local-team",
      claudeMdPreview: "# Local Team",
      agentCount: 1,
    };
    mockCreate.mockResolvedValue(fakeTeam);

    const result = await TeamService.createFromLocal("/home/user/my-team");

    expect(result.source).toBe("local");
    expect(mockSymlink).toHaveBeenCalled();
    expect(mockCreate).toHaveBeenCalled();
  });

  it("throws LOCAL_PATH_INVALID when path does not exist", async () => {
    mockStat.mockRejectedValue(new Error("ENOENT"));

    await expect(
      TeamService.createFromLocal("/nonexistent/path"),
    ).rejects.toThrow(ServiceError);

    try {
      await TeamService.createFromLocal("/nonexistent/path");
    } catch (e) {
      expect((e as ServiceError).code).toBe("LOCAL_PATH_INVALID");
      expect((e as ServiceError).message).toContain("does not exist");
    }
  });

  it("throws LOCAL_PATH_INVALID when path is a file not directory", async () => {
    mockStat.mockResolvedValue({ isDirectory: () => false });

    await expect(
      TeamService.createFromLocal("/home/user/a-file.txt"),
    ).rejects.toThrow(ServiceError);

    try {
      await TeamService.createFromLocal("/home/user/a-file.txt");
    } catch (e) {
      expect((e as ServiceError).code).toBe("LOCAL_PATH_INVALID");
      expect((e as ServiceError).message).toContain("not a directory");
    }
  });

  it("throws LOCAL_PATH_INVALID when directory has no CLAUDE.md", async () => {
    mockStat.mockResolvedValue({ isDirectory: () => true });
    mockAccess.mockRejectedValue(new Error("ENOENT"));

    await expect(
      TeamService.createFromLocal("/home/user/no-claude"),
    ).rejects.toThrow(ServiceError);

    try {
      await TeamService.createFromLocal("/home/user/no-claude");
    } catch (e) {
      expect((e as ServiceError).code).toBe("LOCAL_PATH_INVALID");
      expect((e as ServiceError).message).toContain("CLAUDE.md");
    }
  });
});

describe("TeamService.getAll", () => {
  it("returns all teams sorted by createdAt descending", async () => {
    const teams = [
      { _id: "1", name: "Team A", createdAt: new Date("2024-02-01") },
      { _id: "2", name: "Team B", createdAt: new Date("2024-01-01") },
    ];
    mockFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(teams),
        }),
      }),
    });

    const result = await TeamService.getAll();

    expect(result).toEqual(teams);
    expect(mockFind).toHaveBeenCalled();
  });
});

describe("TeamService.getById", () => {
  it("returns team with claudeMdFull populated from filesystem", async () => {
    const team = {
      _id: "abc123",
      name: "Test Team",
      slug: "test-team",
      fsPath: "/test/data/teams/test-team",
    };
    mockFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(team),
      }),
    });
    mockReadFile.mockResolvedValue("# Test Team\nFull CLAUDE.md content");

    const result = await TeamService.getById("abc123");

    expect(result.claudeMdFull).toBe("# Test Team\nFull CLAUDE.md content");
    expect(result._id).toBe("abc123");
  });

  it("returns claudeMdFull as empty string when CLAUDE.md file is missing on disk", async () => {
    const team = {
      _id: "abc123",
      name: "Test Team",
      fsPath: "/test/data/teams/test-team",
    };
    mockFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(team),
      }),
    });
    mockReadFile.mockRejectedValue(new Error("ENOENT"));

    const result = await TeamService.getById("abc123");

    expect(result.claudeMdFull).toBe("");
  });

  it("throws TEAM_NOT_FOUND for invalid ID", async () => {
    mockFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(TeamService.getById("nonexistent")).rejects.toThrow(ServiceError);

    try {
      await TeamService.getById("nonexistent");
    } catch (e) {
      expect((e as ServiceError).code).toBe("TEAM_NOT_FOUND");
      expect((e as ServiceError).status).toBe(404);
    }
  });

  it("re-scans claudeAssets when cached value is empty (legacy stale cache)", async () => {
    const mockReaddir = fs.readdir as ReturnType<typeof vi.fn>;
    const mockFindByIdAndUpdate = TeamModel.findByIdAndUpdate as ReturnType<typeof vi.fn>;
    const team = {
      _id: "stale1",
      name: "Stale Team",
      fsPath: "/test/data/teams/stale-team",
      claudeAssets: { agents: [], skills: [], rules: [] },
    };
    mockFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(team),
      }),
    });
    mockReadFile.mockImplementation(async (p: string) => {
      if (typeof p === "string" && p.endsWith("CLAUDE.md")) return "# Stale Team";
      return "---\nname: example\n---\nbody";
    });
    mockReaddir.mockImplementation(async (dir: string) => {
      if (dir.endsWith("/.claude/agents")) {
        return [{ name: "alpha.md", isDirectory: () => false, isFile: () => true }];
      }
      if (dir.endsWith("/.claude/skills")) {
        return [{ name: "skill-x", isDirectory: () => true, isFile: () => false }];
      }
      if (dir.endsWith("/.claude/rules")) {
        return [{ name: "rule-y.md", isDirectory: () => false, isFile: () => true }];
      }
      return [];
    });
    mockFindByIdAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });

    const result = await TeamService.getById("stale1");

    expect(mockFindByIdAndUpdate).toHaveBeenCalledWith(
      "stale1",
      expect.objectContaining({
        $set: expect.objectContaining({
          claudeAssets: expect.objectContaining({
            agents: expect.arrayContaining([expect.objectContaining({ name: "alpha" })]),
            skills: expect.arrayContaining([expect.objectContaining({ name: "skill-x" })]),
            rules: expect.arrayContaining([expect.objectContaining({ name: "rule-y" })]),
          }),
        }),
      }),
    );
    expect(result.claudeAssets?.agents).toHaveLength(1);
    expect(result.claudeAssets?.skills).toHaveLength(1);
    expect(result.claudeAssets?.rules).toHaveLength(1);
  });
});

describe("TeamService.deleteById", () => {
  it("deletes MongoDB record and removes directory for zip/git teams", async () => {
    const team = {
      _id: "abc123",
      slug: "test-team",
      source: "zip",
      fsPath: "/test/data/teams/test-team",
    };
    mockFindByIdAndDelete.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(team),
      }),
    });
    mockRm.mockResolvedValue(undefined);

    await TeamService.deleteById("abc123");

    expect(mockFindByIdAndDelete).toHaveBeenCalledWith("abc123");
    expect(mockRm).toHaveBeenCalledWith(
      "/test/data/teams/test-team",
      { recursive: true, force: true },
    );
  });

  it("deletes MongoDB record and removes symlink only for local teams", async () => {
    const team = {
      _id: "local123",
      slug: "local-team",
      source: "local",
      fsPath: "/test/data/teams/local-team",
    };
    mockFindByIdAndDelete.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(team),
      }),
    });
    mockUnlink.mockResolvedValue(undefined);

    await TeamService.deleteById("local123");

    expect(mockUnlink).toHaveBeenCalledWith("/test/data/teams/local-team");
    expect(mockRm).not.toHaveBeenCalled();
  });

  it("still returns success if filesystem delete fails (logs warning)", async () => {
    const team = {
      _id: "abc123",
      slug: "test-team",
      source: "zip",
      fsPath: "/test/data/teams/test-team",
    };
    mockFindByIdAndDelete.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(team),
      }),
    });
    mockRm.mockRejectedValue(new Error("EPERM"));

    // Should not throw
    await TeamService.deleteById("abc123");

    expect(logger.warn).toHaveBeenCalled();
  });

  it("throws TEAM_NOT_FOUND for invalid ID", async () => {
    mockFindByIdAndDelete.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(TeamService.deleteById("nonexistent")).rejects.toThrow(ServiceError);

    try {
      await TeamService.deleteById("nonexistent");
    } catch (e) {
      expect((e as ServiceError).code).toBe("TEAM_NOT_FOUND");
      expect((e as ServiceError).status).toBe(404);
    }
  });
});
