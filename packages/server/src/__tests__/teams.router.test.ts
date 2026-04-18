import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import type { Team } from "@o-team/shared";

// vi.hoisted ensures this runs before hoisted vi.mock calls
const { MockServiceError } = vi.hoisted(() => {
  class MockServiceError extends Error {
    code: string;
    status: number;
    constructor(code: string, message: string, status: number = 400) {
      super(message);
      this.code = code;
      this.status = status;
      this.name = "ServiceError";
    }
  }
  return { MockServiceError };
});

// Mock utils/service-error.js (routers import ServiceError from here)
vi.mock("../utils/service-error.js", () => ({
  ServiceError: MockServiceError,
}));

// Mock TeamService (re-export ServiceError for backward compat)
vi.mock("../services/team-service.js", () => ({
  TeamService: {
    createFromZip: vi.fn(),
    createFromGit: vi.fn(),
    createFromLocal: vi.fn(),
    batchImportLocal: vi.fn(),
    getAll: vi.fn(),
    getById: vi.fn(),
    deleteById: vi.fn(),
  },
  ServiceError: MockServiceError,
}));

import { TeamService, ServiceError } from "../services/team-service.js";

const mockCreateFromZip = TeamService.createFromZip as ReturnType<typeof vi.fn>;
const mockCreateFromGit = TeamService.createFromGit as ReturnType<typeof vi.fn>;
const mockCreateFromLocal = TeamService.createFromLocal as ReturnType<typeof vi.fn>;
const mockBatchImportLocal = TeamService.batchImportLocal as ReturnType<typeof vi.fn>;
const mockGetAll = TeamService.getAll as ReturnType<typeof vi.fn>;
const mockGetById = TeamService.getById as ReturnType<typeof vi.fn>;
const mockDeleteById = TeamService.deleteById as ReturnType<typeof vi.fn>;

const fakeTeam: Partial<Team> = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Team",
  slug: "test-team",
  source: "zip",
  sourceMeta: { originalName: "test.zip" },
  fsPath: "/data/teams/test-team",
  claudeMdPreview: "# Test Team",
  agentCount: 3,
  createdAt: new Date("2024-01-15"),
  updatedAt: new Date("2024-01-15"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/v1/teams", () => {
  it("returns 200 with { teams: [] } when empty", async () => {
    mockGetAll.mockResolvedValue([]);
    const app = createApp();

    const res = await request(app).get("/api/v1/teams");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ teams: [] });
  });

  it("returns 200 with { teams: [team1, team2] } sorted by createdAt desc", async () => {
    const teams = [
      { ...fakeTeam, _id: "507f1f77bcf86cd799439011", name: "Team A" },
      { ...fakeTeam, _id: "507f1f77bcf86cd799439012", name: "Team B" },
    ];
    mockGetAll.mockResolvedValue(teams);
    const app = createApp();

    const res = await request(app).get("/api/v1/teams");

    expect(res.status).toBe(200);
    expect(res.body.teams).toHaveLength(2);
    expect(res.body.teams[0].name).toBe("Team A");
  });
});

describe("POST /api/v1/teams", () => {
  it("with multipart ZIP file returns 201 with { team: Team }", async () => {
    mockCreateFromZip.mockResolvedValue(fakeTeam);
    const app = createApp();
    const zipBuffer = Buffer.from("PK\x03\x04fake-zip-content");

    const res = await request(app)
      .post("/api/v1/teams")
      .field("source", "zip")
      .attach("file", zipBuffer, "test.zip");

    expect(res.status).toBe(201);
    expect(res.body.team).toBeDefined();
    expect(res.body.team.name).toBe("Test Team");
    expect(mockCreateFromZip).toHaveBeenCalled();
  });

  it("with { source: 'git', gitUrl: 'https://...' } returns 201", async () => {
    const gitTeam = {
      ...fakeTeam,
      source: "git",
      sourceMeta: { gitUrl: "https://github.com/user/repo.git" },
    };
    mockCreateFromGit.mockResolvedValue(gitTeam);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "git", gitUrl: "https://github.com/user/repo.git" });

    expect(res.status).toBe(201);
    expect(res.body.team).toBeDefined();
    expect(mockCreateFromGit).toHaveBeenCalledWith(
      "https://github.com/user/repo.git",
      undefined,
    );
  });

  it("with { source: 'local', localPath: '/valid/path' } returns 201", async () => {
    const localTeam = {
      ...fakeTeam,
      source: "local",
      sourceMeta: { localPath: "/valid/path" },
    };
    mockCreateFromLocal.mockResolvedValue(localTeam);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "/valid/path" });

    expect(res.status).toBe(201);
    expect(res.body.team).toBeDefined();
    expect(mockCreateFromLocal).toHaveBeenCalledWith("/valid/path", undefined);
  });

  it("with { source: 'invalid' } returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "invalid" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with { source: 'git' } missing gitUrl returns 400 VALIDATION_ERROR", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "git" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with git source and gitUrl 'http://example.com' returns 400 (must be https)", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "git", gitUrl: "http://example.com/repo.git" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with git source and gitUrl 'not-a-url' returns 400", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "git", gitUrl: "not-a-url" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with local source and localPath './relative' returns 400 (must be absolute)", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "./relative/path" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with name exceeding 200 chars returns 400", async () => {
    const longName = "A".repeat(201);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "/valid/path", name: longName });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("with name '  My Team  ' gets trimmed to 'My Team'", async () => {
    const localTeam = {
      ...fakeTeam,
      name: "My Team",
      source: "local",
      sourceMeta: { localPath: "/valid/path" },
    };
    mockCreateFromLocal.mockResolvedValue(localTeam);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "/valid/path", name: "  My Team  " });

    expect(res.status).toBe(201);
    // The handler reads req.body.name which should be trimmed by express-validator
    expect(mockCreateFromLocal).toHaveBeenCalledWith("/valid/path", "My Team");
  });

  it("forwards ServiceError from TeamService correctly", async () => {
    mockCreateFromGit.mockRejectedValue(
      new ServiceError("GIT_CLONE_FAILED", "Clone failed", 400),
    );
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "git", gitUrl: "https://github.com/user/repo.git" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("GIT_CLONE_FAILED");
    expect(res.body.message).toBe("Clone failed");
  });

  it("with local path auto-detects multi-folder when CLAUDE.md not found at root", async () => {
    // First call fails — no CLAUDE.md at root
    mockCreateFromLocal.mockRejectedValue(
      new MockServiceError("LOCAL_PATH_INVALID", "Directory does not contain CLAUDE.md"),
    );
    // Fallback to batch succeeds
    const batchResult = {
      imported: [
        { ...fakeTeam, _id: "team-a", name: "Team A" },
        { ...fakeTeam, _id: "team-b", name: "Team B" },
      ],
      errors: [],
    };
    mockBatchImportLocal.mockResolvedValue(batchResult);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "/parent/with/teams" });

    expect(res.status).toBe(201);
    expect(res.body.imported).toHaveLength(2);
    expect(res.body.errors).toHaveLength(0);
    expect(mockCreateFromLocal).toHaveBeenCalledWith("/parent/with/teams", undefined);
    expect(mockBatchImportLocal).toHaveBeenCalledWith("/parent/with/teams");
  });

  it("with local path returns single team when CLAUDE.md exists at root", async () => {
    const localTeam = {
      ...fakeTeam,
      source: "local",
      sourceMeta: { localPath: "/team/dir" },
    };
    mockCreateFromLocal.mockResolvedValue(localTeam);
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "/team/dir" });

    expect(res.status).toBe(201);
    expect(res.body.team).toBeDefined();
    expect(res.body.team.name).toBe("Test Team");
    expect(mockBatchImportLocal).not.toHaveBeenCalled();
  });

  it("with local path propagates non-CLAUDE.md errors without fallback", async () => {
    mockCreateFromLocal.mockRejectedValue(
      new MockServiceError("LOCAL_PATH_INVALID", "Path does not exist"),
    );
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/teams")
      .send({ source: "local", localPath: "/nonexistent" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("LOCAL_PATH_INVALID");
    expect(res.body.message).toBe("Path does not exist");
    expect(mockBatchImportLocal).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/teams/:teamId", () => {
  it("returns 200 with { team: { ...teamFields, claudeMdFull } }", async () => {
    const teamDetail = { ...fakeTeam, claudeMdFull: "# Full CLAUDE.md content" };
    mockGetById.mockResolvedValue(teamDetail);
    const app = createApp();

    const res = await request(app).get("/api/v1/teams/507f1f77bcf86cd799439011");

    expect(res.status).toBe(200);
    expect(res.body.team).toBeDefined();
    expect(res.body.team.claudeMdFull).toBe("# Full CLAUDE.md content");
  });

  it("returns 400 VALIDATION_ERROR for invalid ObjectId", async () => {
    const app = createApp();

    const res = await request(app).get("/api/v1/teams/not-valid-id");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });

  it("returns 404 TEAM_NOT_FOUND for nonexistent ID", async () => {
    mockGetById.mockRejectedValue(
      new ServiceError("TEAM_NOT_FOUND", "Team not found", 404),
    );
    const app = createApp();

    const res = await request(app).get("/api/v1/teams/507f1f77bcf86cd799439012");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("TEAM_NOT_FOUND");
  });
});

describe("DELETE /api/v1/teams/:teamId", () => {
  it("returns 204 for valid deletion", async () => {
    mockDeleteById.mockResolvedValue(undefined);
    const app = createApp();

    const res = await request(app).delete("/api/v1/teams/507f1f77bcf86cd799439011");

    expect(res.status).toBe(204);
    expect(mockDeleteById).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("returns 404 TEAM_NOT_FOUND for nonexistent ID", async () => {
    mockDeleteById.mockRejectedValue(
      new ServiceError("TEAM_NOT_FOUND", "Team not found", 404),
    );
    const app = createApp();

    const res = await request(app).delete("/api/v1/teams/507f1f77bcf86cd799439012");

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("TEAM_NOT_FOUND");
  });

  it("returns 400 VALIDATION_ERROR for invalid ObjectId", async () => {
    const app = createApp();

    const res = await request(app).delete("/api/v1/teams/bad-id");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
  });
});
