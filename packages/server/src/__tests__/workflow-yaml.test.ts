import { describe, it, expect, vi, beforeEach } from "vitest";
import yaml from "js-yaml";

// --- Hoisted mock variables ---
const { mockWorkflowFindById, mockTeamFind } = vi.hoisted(() => ({
  mockWorkflowFindById: vi.fn(),
  mockTeamFind: vi.fn(),
}));

// --- Mock models ---
vi.mock("../models/workflow.model.js", () => ({
  WorkflowModel: {
    create: vi.fn(),
    find: vi.fn(),
    findById: mockWorkflowFindById,
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
}));

vi.mock("../models/run.model.js", () => ({
  RunModel: {
    findOne: vi.fn(),
  },
}));

vi.mock("../models/team.model.js", () => ({
  TeamModel: {
    find: mockTeamFind,
  },
}));

import { WorkflowService } from "../services/workflow-service.js";
import { ServiceError } from "../utils/service-error.js";

const fakeWorkflow = {
  _id: "507f1f77bcf86cd799439011",
  name: "Test Workflow",
  description: "A test workflow",
  isTemplate: false,
  nodes: [
    {
      id: "node-1",
      teamId: "team-abc",
      teamSlug: "scout",
      label: "Scout Node",
      position: { x: 100, y: 200 },
      config: {
        command: "claude -p",
        workingDir: "/tmp",
        readPaths: ["/src"],
        writePaths: ["/out"],
        autoProceed: true,
        timeoutSeconds: 600,
        envOverrides: { NODE_ENV: "test" },
        prompt: "Analyze the code",
      },
    },
  ],
  edges: [
    { id: "edge-1", source: "node-1", target: "node-2" },
  ],
  createdAt: new Date("2024-01-15"),
  updatedAt: new Date("2024-01-15"),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("WorkflowService.exportYaml", () => {
  it("returns YAML with version, name, description, nodes, and edges", async () => {
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeWorkflow),
      }),
    });

    const result = await WorkflowService.exportYaml("507f1f77bcf86cd799439011");
    const parsed = yaml.load(result.yaml) as Record<string, unknown>;

    expect(parsed.version).toBe("1");
    expect(parsed.name).toBe("Test Workflow");
    expect(parsed.description).toBe("A test workflow");
    expect(result.slug).toBe("test-workflow");

    const nodes = parsed.nodes as Array<Record<string, unknown>>;
    expect(nodes).toHaveLength(1);
    expect(nodes[0].id).toBe("node-1");
    expect(nodes[0].teamSlug).toBe("scout");
    expect(nodes[0].label).toBe("Scout Node");

    const nodePos = nodes[0].position as Record<string, number>;
    expect(nodePos.x).toBe(100);
    expect(nodePos.y).toBe(200);

    const config = nodes[0].config as Record<string, unknown>;
    expect(config.prompt).toBe("Analyze the code");
    expect(config.autoProceed).toBe(true);
    expect(config.timeoutSeconds).toBe(600);
    expect(config.envOverrides).toEqual({ NODE_ENV: "test" });

    const edges = parsed.edges as Array<Record<string, unknown>>;
    expect(edges).toHaveLength(1);
    expect(edges[0].id).toBe("edge-1");
    expect(edges[0].source).toBe("node-1");
    expect(edges[0].target).toBe("node-2");
  });

  it("strips internal fields (_id, teamId, createdAt, updatedAt, isTemplate) from output", async () => {
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeWorkflow),
      }),
    });

    const result = await WorkflowService.exportYaml("507f1f77bcf86cd799439011");
    const yamlStr = result.yaml;

    expect(yamlStr).not.toContain("_id");
    expect(yamlStr).not.toContain("teamId");
    expect(yamlStr).not.toContain("createdAt");
    expect(yamlStr).not.toContain("updatedAt");
    expect(yamlStr).not.toContain("isTemplate");
  });

  it("throws WORKFLOW_NOT_FOUND for non-existent workflow", async () => {
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    await expect(WorkflowService.exportYaml("nonexistent")).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.exportYaml("nonexistent");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("WORKFLOW_NOT_FOUND");
      expect(err.status).toBe(404);
    }
  });
});

describe("WorkflowService.importYaml", () => {
  const validYaml = `
version: "1"
name: Imported Workflow
description: A workflow from YAML
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position:
      x: 0
      y: 0
    config:
      prompt: "test prompt"
      autoProceed: false
      timeoutSeconds: 300
      envOverrides: {}
edges:
  - id: e1
    source: n1
    target: n2
`;

  it("parses valid YAML and resolves team slugs", async () => {
    mockTeamFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([
          { _id: "team-id-scout", slug: "scout" },
        ]),
      }),
    });

    const result = await WorkflowService.importYaml(validYaml);

    expect(result.name).toBe("Imported Workflow");
    expect(result.description).toBe("A workflow from YAML");
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].teamId).toBe("team-id-scout");
    expect(result.nodes[0].teamSlug).toBe("scout");
    expect(result.nodes[0].config.prompt).toBe("test prompt");
    expect(result.unresolvedTeams).toEqual([]);
    expect(result.edges).toHaveLength(1);
    expect(result.edges[0].id).toBe("e1");
  });

  it("returns unresolved slugs when team is not found", async () => {
    mockTeamFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([]),
      }),
    });

    const result = await WorkflowService.importYaml(validYaml);

    expect(result.unresolvedTeams).toEqual(["scout"]);
    expect(result.nodes[0].teamId).toBe("");
  });

  it("throws INVALID_YAML_SCHEMA for missing version field", async () => {
    const noVersion = `
name: Test
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position: {x: 0, y: 0}
    config: {}
edges: []
`;
    await expect(WorkflowService.importYaml(noVersion)).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.importYaml(noVersion);
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("INVALID_YAML_SCHEMA");
    }
  });

  it("throws INVALID_YAML_SCHEMA for unsupported version", async () => {
    const v2 = `
version: "2"
name: Test
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position: {x: 0, y: 0}
    config: {}
edges: []
`;
    await expect(WorkflowService.importYaml(v2)).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.importYaml(v2);
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("INVALID_YAML_SCHEMA");
    }
  });

  it("throws INVALID_YAML_SCHEMA for missing name field", async () => {
    const noName = `
version: "1"
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position: {x: 0, y: 0}
    config: {}
edges: []
`;
    await expect(WorkflowService.importYaml(noName)).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.importYaml(noName);
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("INVALID_YAML_SCHEMA");
    }
  });

  it("throws INVALID_YAML_SCHEMA for missing or empty nodes array", async () => {
    const emptyNodes = `
version: "1"
name: Test
nodes: []
edges: []
`;
    await expect(WorkflowService.importYaml(emptyNodes)).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.importYaml(emptyNodes);
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("INVALID_YAML_SCHEMA");
    }
  });

  it("throws INVALID_YAML for malformed YAML syntax", async () => {
    const badYaml = `
version: "1
name: broken
`;
    await expect(WorkflowService.importYaml(badYaml)).rejects.toThrow(ServiceError);

    try {
      await WorkflowService.importYaml(badYaml);
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("INVALID_YAML");
    }
  });

  it("populates default config values for missing optional fields", async () => {
    const minimalConfig = `
version: "1"
name: Minimal
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position: {x: 0, y: 0}
    config: {}
edges: []
`;
    mockTeamFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([
          { _id: "team-id-scout", slug: "scout" },
        ]),
      }),
    });

    const result = await WorkflowService.importYaml(minimalConfig);
    const nodeConfig = result.nodes[0].config;

    expect(nodeConfig.prompt).toBe("");
    expect(nodeConfig.autoProceed).toBe(false);
    expect(nodeConfig.timeoutSeconds).toBe(1800);
    expect(nodeConfig.envOverrides).toEqual({});
    expect(nodeConfig.command).toBe("");
    expect(nodeConfig.workingDir).toBe("");
    expect(nodeConfig.readPaths).toEqual([]);
    expect(nodeConfig.writePaths).toEqual([]);
  });

  it("preserves model and effort when present in YAML", async () => {
    const yamlWithOverrides = `
version: "1"
name: Override Workflow
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position: {x: 0, y: 0}
    config:
      prompt: "do thing"
      model: claude-opus-4-7
      effort: max
edges: []
`;
    mockTeamFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([
          { _id: "team-id-scout", slug: "scout" },
        ]),
      }),
    });

    const result = await WorkflowService.importYaml(yamlWithOverrides);
    expect(result.nodes[0].config.model).toBe("claude-opus-4-7");
    expect(result.nodes[0].config.effort).toBe("max");
  });

  it("drops invalid effort values during import", async () => {
    const yamlBadEffort = `
version: "1"
name: Bad Effort
nodes:
  - id: n1
    teamSlug: scout
    label: Scout
    position: {x: 0, y: 0}
    config:
      effort: turbo
edges: []
`;
    mockTeamFind.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([
          { _id: "team-id-scout", slug: "scout" },
        ]),
      }),
    });

    const result = await WorkflowService.importYaml(yamlBadEffort);
    expect(result.nodes[0].config.effort).toBeUndefined();
  });
});

describe("WorkflowService.exportYaml model/effort", () => {
  it("includes model and effort in YAML when set on node", async () => {
    const workflowWithOverrides = {
      ...fakeWorkflow,
      nodes: [
        {
          ...fakeWorkflow.nodes[0],
          config: {
            ...fakeWorkflow.nodes[0].config,
            model: "claude-sonnet-4-6",
            effort: "high",
          },
        },
      ],
    };
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(workflowWithOverrides),
      }),
    });

    const result = await WorkflowService.exportYaml("507f1f77bcf86cd799439011");
    const parsed = yaml.load(result.yaml) as Record<string, unknown>;
    const nodes = parsed.nodes as Array<Record<string, unknown>>;
    const config = nodes[0].config as Record<string, unknown>;

    expect(config.model).toBe("claude-sonnet-4-6");
    expect(config.effort).toBe("high");
  });

  it("omits model and effort from YAML when not set on node", async () => {
    mockWorkflowFindById.mockReturnValue({
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(fakeWorkflow),
      }),
    });

    const result = await WorkflowService.exportYaml("507f1f77bcf86cd799439011");
    const parsed = yaml.load(result.yaml) as Record<string, unknown>;
    const nodes = parsed.nodes as Array<Record<string, unknown>>;
    const config = nodes[0].config as Record<string, unknown>;

    expect(config.model).toBeUndefined();
    expect(config.effort).toBeUndefined();
  });
});
