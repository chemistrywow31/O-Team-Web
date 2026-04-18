import { describe, it, expect, vi, beforeEach } from "vitest";

// Hoisted mocks must be declared before vi.mock factories
const mocks = vi.hoisted(() => ({
  teamFindOne: vi.fn(),
  teamCreate: vi.fn(),
  teamCountDocuments: vi.fn(),
  workflowCreate: vi.fn(),
  workflowFindOne: vi.fn(),
  fsCp: vi.fn(),
  fsReadFile: vi.fn(),
  fsMkdir: vi.fn(),
}));

vi.mock("../models/team.model.js", () => ({
  TeamModel: {
    findOne: mocks.teamFindOne,
    create: mocks.teamCreate,
    countDocuments: mocks.teamCountDocuments,
  },
}));

vi.mock("../models/workflow.model.js", () => ({
  WorkflowModel: {
    findOne: mocks.workflowFindOne,
  },
}));

vi.mock("./workflow-service.js", () => ({
  WorkflowService: {
    create: mocks.workflowCreate,
  },
}));

vi.mock("fs/promises", () => ({
  default: {
    cp: mocks.fsCp,
    readFile: mocks.fsReadFile,
    mkdir: mocks.fsMkdir,
  },
  cp: mocks.fsCp,
  readFile: mocks.fsReadFile,
  mkdir: mocks.fsMkdir,
}));

vi.mock("../utils/claude-md-parser.js", () => ({
  parseName: (content: string) => {
    const match = /^# (.+)$/m.exec(content);
    return match ? match[1].trim() : null;
  },
  parsePreview: (content: string) => content.slice(0, 500),
  countAgents: () => Promise.resolve(0),
}));

vi.mock("../config.js", () => ({
  config: { dataRoot: "/tmp/test-data" },
}));

vi.mock("../logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe("DemoService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: readFile returns a simple CLAUDE.md content
    mocks.fsReadFile.mockResolvedValue("# Scout\n\nA demo team");
    mocks.fsCp.mockResolvedValue(undefined);
    mocks.fsMkdir.mockResolvedValue(undefined);
  });

  describe("loadDemoTeams", () => {
    it("creates 3 teams (scout, analyst, advisor) when no teams with these slugs exist in DB", async () => {
      // findOne returns null for all slugs (none exist)
      mocks.teamFindOne.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) });
      mocks.teamCreate.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ _id: `id-${data.slug}`, ...data }),
      );
      mocks.fsReadFile.mockImplementation((filePath: string) => {
        if (filePath.includes("scout")) return Promise.resolve("# Scout\n\nResearch agent");
        if (filePath.includes("analyst")) return Promise.resolve("# Analyst\n\nAnalysis agent");
        if (filePath.includes("advisor")) return Promise.resolve("# Advisor\n\nAdvisor agent");
        return Promise.resolve("");
      });

      const { DemoService } = await import("./demo-service.js");
      const result = await DemoService.loadDemoTeams();

      expect(result.loaded).toHaveLength(3);
      expect(result.skipped).toHaveLength(0);
      expect(mocks.teamCreate).toHaveBeenCalledTimes(3);

      // Verify slugs
      const slugs = mocks.teamCreate.mock.calls.map((c: Array<Record<string, unknown>>) => c[0].slug);
      expect(slugs).toContain("scout");
      expect(slugs).toContain("analyst");
      expect(slugs).toContain("advisor");

      // Verify source is "demo"
      for (const call of mocks.teamCreate.mock.calls) {
        expect((call as Array<Record<string, unknown>>)[0].source).toBe("demo");
      }
    });

    it("is idempotent - calling twice does not duplicate teams (check by slug match)", async () => {
      // findOne returns existing team for all slugs
      mocks.teamFindOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve({ _id: "existing-id", slug: "scout" }) }),
      });

      const { DemoService } = await import("./demo-service.js");
      const result = await DemoService.loadDemoTeams();

      expect(result.loaded).toHaveLength(0);
      expect(result.skipped).toHaveLength(3);
      expect(mocks.teamCreate).not.toHaveBeenCalled();
    });

    it("copies CLAUDE.md files to data/teams/{slug}/ directory", async () => {
      mocks.teamFindOne.mockReturnValue({ lean: () => ({ exec: () => Promise.resolve(null) }) });
      mocks.teamCreate.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ _id: `id-${data.slug}`, ...data }),
      );

      const { DemoService } = await import("./demo-service.js");
      await DemoService.loadDemoTeams();

      // fs.cp should have been called 3 times (once per team)
      expect(mocks.fsCp).toHaveBeenCalledTimes(3);

      // Each call should copy to data/teams/{slug}/
      for (const call of mocks.fsCp.mock.calls) {
        const destPath = (call as string[])[1];
        expect(destPath).toMatch(/\/tmp\/test-data\/teams\/(scout|analyst|advisor)/);
      }
    });
  });

  describe("createSampleWorkflow", () => {
    it("creates a 'Quick Insight' template with isTemplate=true, 3 nodes in sequence, 2 edges", async () => {
      mocks.workflowFindOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(null) }),
      });
      // Return team docs for slug lookups
      mocks.teamFindOne.mockImplementation((query: Record<string, unknown>) => {
        const slug = query.slug as string;
        return {
          lean: () => ({
            exec: () => Promise.resolve({ _id: `id-${slug}`, slug }),
          }),
        };
      });
      mocks.workflowCreate.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ _id: "wf-id", ...data }),
      );

      const { DemoService } = await import("./demo-service.js");
      const result = await DemoService.createSampleWorkflow();

      expect(result).not.toBeNull();
      expect(mocks.workflowCreate).toHaveBeenCalledTimes(1);

      const createArg = mocks.workflowCreate.mock.calls[0][0] as Record<string, unknown>;
      expect(createArg.name).toBe("Quick Insight");
      expect(createArg.isTemplate).toBe(true);
      expect(createArg.nodes).toHaveLength(3);
      expect(createArg.edges).toHaveLength(2);
    });

    it("sets autoProceed=true on scout and analyst nodes, autoProceed=false on advisor (gate node)", async () => {
      mocks.workflowFindOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(null) }),
      });
      mocks.teamFindOne.mockImplementation((query: Record<string, unknown>) => {
        const slug = query.slug as string;
        return {
          lean: () => ({
            exec: () => Promise.resolve({ _id: `id-${slug}`, slug }),
          }),
        };
      });
      mocks.workflowCreate.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ _id: "wf-id", ...data }),
      );

      const { DemoService } = await import("./demo-service.js");
      await DemoService.createSampleWorkflow();

      const createArg = mocks.workflowCreate.mock.calls[0][0] as Record<string, unknown>;
      const nodes = createArg.nodes as Array<{ id: string; config: { autoProceed: boolean } }>;

      const scoutNode = nodes.find((n) => n.id === "demo-scout");
      const analystNode = nodes.find((n) => n.id === "demo-analyst");
      const advisorNode = nodes.find((n) => n.id === "demo-advisor");

      expect(scoutNode?.config.autoProceed).toBe(true);
      expect(analystNode?.config.autoProceed).toBe(true);
      expect(advisorNode?.config.autoProceed).toBe(false);
    });

    it("is idempotent - does not create duplicate if 'Quick Insight' template already exists", async () => {
      mocks.workflowFindOne.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve({ _id: "existing-wf", name: "Quick Insight" }),
        }),
      });

      const { DemoService } = await import("./demo-service.js");
      const result = await DemoService.createSampleWorkflow();

      expect(result).toBeNull();
      expect(mocks.workflowCreate).not.toHaveBeenCalled();
    });

    it("each node in sample workflow has a pre-written prompt string (non-empty)", async () => {
      mocks.workflowFindOne.mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(null) }),
      });
      mocks.teamFindOne.mockImplementation((query: Record<string, unknown>) => {
        const slug = query.slug as string;
        return {
          lean: () => ({
            exec: () => Promise.resolve({ _id: `id-${slug}`, slug }),
          }),
        };
      });
      mocks.workflowCreate.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ _id: "wf-id", ...data }),
      );

      const { DemoService } = await import("./demo-service.js");
      await DemoService.createSampleWorkflow();

      const createArg = mocks.workflowCreate.mock.calls[0][0] as Record<string, unknown>;
      const nodes = createArg.nodes as Array<{ config: { prompt: string } }>;

      for (const node of nodes) {
        expect(node.config.prompt).toBeTruthy();
        expect(node.config.prompt.length).toBeGreaterThan(10);
      }
    });
  });
});
