import { describe, it, expect, vi, beforeEach } from "vitest";

// Hoisted mocks
const { MockWorkflowService, MockTeamService, mockExecFile } = vi.hoisted(() => {
  const mockExecFile = vi.fn();
  return {
    MockWorkflowService: {
      getById: vi.fn(),
    },
    MockTeamService: {
      getById: vi.fn(),
    },
    mockExecFile,
  };
});

vi.mock("../workflow-service.js", () => ({
  WorkflowService: MockWorkflowService,
}));

vi.mock("../team-service.js", () => ({
  TeamService: MockTeamService,
}));

vi.mock("child_process", () => ({
  execFile: mockExecFile,
}));

import { PromptGenService } from "../prompt-gen-service.js";
import { ServiceError } from "../../utils/service-error.js";

// Test fixtures
function makeNode(
  id: string,
  label: string,
  teamId: string,
  prompt = "",
): {
  id: string;
  teamId: string;
  teamSlug: string;
  label: string;
  position: { x: number; y: number };
  config: {
    command: string;
    workingDir: string;
    readPaths: string[];
    writePaths: string[];
    autoProceed: boolean;
    timeoutSeconds: number;
    envOverrides: Record<string, string>;
    prompt: string;
  };
} {
  return {
    id,
    teamId,
    teamSlug: `team-${teamId}`,
    label,
    position: { x: 0, y: 0 },
    config: {
      command: "",
      workingDir: "/tmp",
      readPaths: [],
      writePaths: [],
      autoProceed: false,
      timeoutSeconds: 300,
      envOverrides: {},
      prompt,
    },
  };
}

const fakeWorkflow = {
  _id: "wf1",
  name: "Data Analysis Pipeline",
  description: "Analyze customer data and produce reports",
  isTemplate: false,
  nodes: [
    makeNode("n1", "Scout", "t1"),
    makeNode("n2", "Analyst", "t2"),
    makeNode("n3", "Reporter", "t3"),
  ],
  edges: [
    { id: "e1", source: "n1", target: "n2" },
    { id: "e2", source: "n2", target: "n3" },
  ],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const fakeTeam = (claudeMd: string) => ({
  _id: "t1",
  name: "Test Team",
  slug: "test-team",
  source: "local" as const,
  sourceMeta: {},
  fsPath: "/tmp/team",
  claudeMdPreview: "preview",
  agentCount: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  claudeMdFull: claudeMd,
});

function setupExecFileMock(
  stdout: string,
  stderr = "",
  exitCode = 0,
): void {
  mockExecFile.mockImplementation(
    (
      _cmd: string,
      _args: string[],
      _opts: Record<string, unknown>,
      cb: (err: Error | null, result: { stdout: string; stderr: string }) => void,
    ) => {
      if (exitCode !== 0) {
        const err = new Error("process failed") as Error & { code: number };
        err.code = exitCode;
        cb(err, { stdout: "", stderr });
      } else {
        cb(null, { stdout, stderr });
      }
    },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PromptGenService.assembleMetaPrompt", () => {
  it("assembles meta-prompt for first node (no upstream) with workflow objective and team CLAUDE.md", () => {
    const result = PromptGenService.assembleMetaPrompt("Build a data pipeline", [
      {
        nodeId: "n1",
        label: "Scout",
        position: "first",
        teamClaudeMd: "# Scout Team\nGathers data from sources.",
        upstreamContext: [],
      },
    ]);

    expect(result).toContain("Build a data pipeline");
    expect(result).toContain("Scout");
    expect(result).toContain("first");
    expect(result).toContain("Scout Team");
    expect(result).toContain("output.md");
    expect(result).toContain("JSON");
  });

  it("assembles meta-prompt for middle node with upstream node labels and prompts", () => {
    const result = PromptGenService.assembleMetaPrompt("Build a data pipeline", [
      {
        nodeId: "n2",
        label: "Analyst",
        position: "middle",
        teamClaudeMd: "# Analyst Team\nAnalyzes data.",
        upstreamContext: [
          { label: "Scout", prompt: "Gather all customer data" },
        ],
      },
    ]);

    expect(result).toContain("Analyst");
    expect(result).toContain("middle");
    expect(result).toContain("input.md");
    expect(result).toContain("output.md");
    expect(result).toContain("Scout");
    expect(result).toContain("Gather all customer data");
  });

  it("assembles meta-prompt for last node with final deliverable focus and input.md reference", () => {
    const result = PromptGenService.assembleMetaPrompt("Build a data pipeline", [
      {
        nodeId: "n3",
        label: "Reporter",
        position: "last",
        teamClaudeMd: "# Reporter Team\nProduces reports.",
        upstreamContext: [
          { label: "Analyst", prompt: "Analyze the gathered data" },
        ],
      },
    ]);

    expect(result).toContain("Reporter");
    expect(result).toContain("last");
    expect(result).toContain("input.md");
    expect(result).toContain("final deliverable");
    // The general instructions mention output.md for all position types,
    // but the last node instructions specifically mention "final deliverable"
    expect(result).toContain("focus on producing the final deliverable");
  });

  it("includes workflow description when present in objective", () => {
    const result = PromptGenService.assembleMetaPrompt(
      "Data Analysis Pipeline: Analyze customer data and produce reports",
      [
        {
          nodeId: "n1",
          label: "Scout",
          position: "first",
          teamClaudeMd: "# Scout",
          upstreamContext: [],
        },
      ],
    );

    expect(result).toContain("Data Analysis Pipeline");
    expect(result).toContain("Analyze customer data and produce reports");
  });
});

describe("PromptGenService.generatePrompts", () => {
  it("throws ServiceError NO_OBJECTIVE when workflow has no name and no description", async () => {
    const emptyWorkflow = {
      ...fakeWorkflow,
      name: "",
      description: "",
    };
    MockWorkflowService.getById.mockResolvedValue(emptyWorkflow);

    await expect(
      PromptGenService.generatePrompts("wf1"),
    ).rejects.toThrow(ServiceError);

    try {
      await PromptGenService.generatePrompts("wf1");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("NO_OBJECTIVE");
      expect(err.status).toBe(400);
    }
  });

  it("generates prompts only for specified nodeIds when provided", async () => {
    MockWorkflowService.getById.mockResolvedValue(fakeWorkflow);
    MockTeamService.getById.mockResolvedValue(fakeTeam("# Team\nDoes stuff."));

    const generatedPrompts = [
      { nodeId: "n2", prompt: "Generated prompt for Analyst" },
    ];
    setupExecFileMock(JSON.stringify({ prompts: generatedPrompts }));

    const result = await PromptGenService.generatePrompts("wf1", ["n2"]);

    expect(result).toEqual(generatedPrompts);
    // Should only generate for n2, not n1 or n3
    expect(mockExecFile).toHaveBeenCalledTimes(1);
  });

  it("generates for all nodes with empty prompts when no nodeIds provided", async () => {
    // All nodes have empty prompts in fakeWorkflow
    MockWorkflowService.getById.mockResolvedValue(fakeWorkflow);
    MockTeamService.getById.mockResolvedValue(fakeTeam("# Team\nDoes stuff."));

    const generatedPrompts = [
      { nodeId: "n1", prompt: "Generated for Scout" },
      { nodeId: "n2", prompt: "Generated for Analyst" },
      { nodeId: "n3", prompt: "Generated for Reporter" },
    ];
    setupExecFileMock(JSON.stringify({ prompts: generatedPrompts }));

    const result = await PromptGenService.generatePrompts("wf1");

    expect(result).toEqual(generatedPrompts);
  });

  it("handles claude -p spawn failure gracefully", async () => {
    MockWorkflowService.getById.mockResolvedValue(fakeWorkflow);
    MockTeamService.getById.mockResolvedValue(fakeTeam("# Team"));

    setupExecFileMock("", "Claude process crashed", 1);

    await expect(
      PromptGenService.generatePrompts("wf1"),
    ).rejects.toThrow(ServiceError);

    try {
      await PromptGenService.generatePrompts("wf1");
    } catch (e) {
      const err = e as ServiceError;
      expect(err.code).toBe("GENERATION_FAILED");
      expect(err.status).toBe(500);
    }
  });

  it("skips nodes that already have prompts when no nodeIds specified", async () => {
    const workflowWithPrompts = {
      ...fakeWorkflow,
      nodes: [
        makeNode("n1", "Scout", "t1", "Existing prompt for Scout"),
        makeNode("n2", "Analyst", "t2"), // empty
        makeNode("n3", "Reporter", "t3", "Existing prompt for Reporter"),
      ],
    };
    MockWorkflowService.getById.mockResolvedValue(workflowWithPrompts);
    MockTeamService.getById.mockResolvedValue(fakeTeam("# Team"));

    const generatedPrompts = [
      { nodeId: "n2", prompt: "Generated for Analyst" },
    ];
    setupExecFileMock(JSON.stringify({ prompts: generatedPrompts }));

    const result = await PromptGenService.generatePrompts("wf1");

    expect(result).toEqual(generatedPrompts);
  });

  it("returns empty array when no target nodes found", async () => {
    const workflowAllFilled = {
      ...fakeWorkflow,
      nodes: [
        makeNode("n1", "Scout", "t1", "Prompt 1"),
        makeNode("n2", "Analyst", "t2", "Prompt 2"),
        makeNode("n3", "Reporter", "t3", "Prompt 3"),
      ],
    };
    MockWorkflowService.getById.mockResolvedValue(workflowAllFilled);

    const result = await PromptGenService.generatePrompts("wf1");

    expect(result).toEqual([]);
    expect(mockExecFile).not.toHaveBeenCalled();
  });

  it("uses provided objective override instead of workflow name", async () => {
    MockWorkflowService.getById.mockResolvedValue(fakeWorkflow);
    MockTeamService.getById.mockResolvedValue(fakeTeam("# Team"));

    const generatedPrompts = [
      { nodeId: "n1", prompt: "Custom objective prompt" },
      { nodeId: "n2", prompt: "Custom objective prompt 2" },
      { nodeId: "n3", prompt: "Custom objective prompt 3" },
    ];
    setupExecFileMock(JSON.stringify({ prompts: generatedPrompts }));

    await PromptGenService.generatePrompts("wf1", undefined, "Custom override objective");

    // The execFile call should have been made with a prompt containing the custom objective
    const callArgs = mockExecFile.mock.calls[0];
    const metaPromptArg = callArgs[1][1]; // args[1] is the -p prompt
    expect(metaPromptArg).toContain("Custom override objective");
  });

  it("uses fallback when team CLAUDE.md is empty", async () => {
    MockWorkflowService.getById.mockResolvedValue({
      ...fakeWorkflow,
      nodes: [makeNode("n1", "Scout", "t1")],
      edges: [],
    });
    MockTeamService.getById.mockResolvedValue(fakeTeam(""));

    const generatedPrompts = [
      { nodeId: "n1", prompt: "Generated prompt" },
    ];
    setupExecFileMock(JSON.stringify({ prompts: generatedPrompts }));

    await PromptGenService.generatePrompts("wf1");

    const callArgs = mockExecFile.mock.calls[0];
    const metaPromptArg = callArgs[1][1];
    expect(metaPromptArg).toContain("No team instructions available");
  });
});

describe("PromptGenService.resolveTopologicalOrder", () => {
  it("returns nodes in edge-defined order", () => {
    const nodes = [
      makeNode("n3", "Reporter", "t3"),
      makeNode("n1", "Scout", "t1"),
      makeNode("n2", "Analyst", "t2"),
    ];
    const edges = [
      { id: "e1", source: "n1", target: "n2" },
      { id: "e2", source: "n2", target: "n3" },
    ];

    // Access private method via bracket notation for testing
    const ordered = (PromptGenService as unknown as {
      resolveTopologicalOrder: (
        nodes: typeof fakeWorkflow.nodes,
        edges: typeof fakeWorkflow.edges,
      ) => typeof fakeWorkflow.nodes;
    }).resolveTopologicalOrder(nodes, edges);

    expect(ordered[0].id).toBe("n1");
    expect(ordered[1].id).toBe("n2");
    expect(ordered[2].id).toBe("n3");
  });

  it("handles disconnected nodes by appending them at end", () => {
    const nodes = [
      makeNode("n1", "Scout", "t1"),
      makeNode("n2", "Analyst", "t2"),
      makeNode("n3", "Isolated", "t3"),
    ];
    const edges = [
      { id: "e1", source: "n1", target: "n2" },
    ];

    const ordered = (PromptGenService as unknown as {
      resolveTopologicalOrder: (
        nodes: typeof fakeWorkflow.nodes,
        edges: typeof fakeWorkflow.edges,
      ) => typeof fakeWorkflow.nodes;
    }).resolveTopologicalOrder(nodes, edges);

    // n1 before n2, n3 appears somewhere (appended as disconnected)
    const ids = ordered.map((n) => n.id);
    expect(ids.indexOf("n1")).toBeLessThan(ids.indexOf("n2"));
    expect(ids).toContain("n3");
  });
});
