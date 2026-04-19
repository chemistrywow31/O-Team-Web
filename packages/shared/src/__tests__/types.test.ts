import { describe, it, expect } from "vitest";
import type {
  Team,
  TeamSourceMeta,
  Workflow,
  WorkflowNode,
  WorkflowEdge,
  NodeConfig,
  Run,
  RunNode,
  RunNodeLog,
  NodeState,
  RunState,
  ErrorResponse,
  RunStateEvent,
  RunNodeStateEvent,
  RunCompleteEvent,
  PtyOutputEvent,
  WorkspaceChangeEvent,
  ReconnectCatchupEvent,
} from "../index.js";

describe("@o-team/shared type exports", () => {
  describe("NodeState", () => {
    it("should accept exactly 7 valid values", () => {
      const validStates: NodeState[] = [
        "PENDING",
        "RUNNING",
        "CHECKING",
        "PAUSED_FOR_REVIEW",
        "COMPLETE",
        "ERROR",
        "SKIPPED",
      ];
      expect(validStates).toHaveLength(7);
    });

    it("should be assignable for each valid value", () => {
      const pending: NodeState = "PENDING";
      const running: NodeState = "RUNNING";
      const checking: NodeState = "CHECKING";
      const paused: NodeState = "PAUSED_FOR_REVIEW";
      const complete: NodeState = "COMPLETE";
      const error: NodeState = "ERROR";
      const skipped: NodeState = "SKIPPED";
      expect([pending, running, checking, paused, complete, error, skipped]).toHaveLength(7);
    });
  });

  describe("RunState", () => {
    it("should accept exactly 6 valid values", () => {
      const validStates: RunState[] = [
        "PENDING",
        "RUNNING",
        "PAUSED",
        "COMPLETE",
        "ERROR",
        "CANCELLED",
      ];
      expect(validStates).toHaveLength(6);
    });

    it("should be assignable for each valid value", () => {
      const pending: RunState = "PENDING";
      const running: RunState = "RUNNING";
      const paused: RunState = "PAUSED";
      const complete: RunState = "COMPLETE";
      const error: RunState = "ERROR";
      const cancelled: RunState = "CANCELLED";
      expect([pending, running, paused, complete, error, cancelled]).toHaveLength(6);
    });
  });

  describe("Team interface", () => {
    it("should have all required fields", () => {
      const meta: TeamSourceMeta = { originalName: "test.zip" };
      const team: Team = {
        _id: "507f1f77bcf86cd799439011",
        name: "Test Team",
        slug: "test-team",
        source: "zip",
        sourceMeta: meta,
        fsPath: "/data/teams/test-team",
        claudeMdPreview: "# Test Team",
        agentCount: 3,
        entrySkill: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(team._id).toBeDefined();
      expect(team.name).toBeDefined();
      expect(team.slug).toBeDefined();
      expect(team.source).toBeDefined();
      expect(team.sourceMeta).toBe(meta);
      expect(team.fsPath).toBeDefined();
      expect(team.claudeMdPreview).toBeDefined();
      expect(team.agentCount).toBeDefined();
    });

    it("should accept all valid source types", () => {
      const sources: Team["source"][] = ["zip", "git", "local"];
      expect(sources).toHaveLength(3);
    });
  });

  describe("Workflow interface", () => {
    it("should have nodes and edges arrays", () => {
      const node: WorkflowNode = {
        id: "node-1",
        teamId: "team-1",
        teamSlug: "test-team",
        label: "Test Node",
        position: { x: 100, y: 200 },
        config: {
          command: "claude",
          workingDir: "/workspace",
          readPaths: [],
          writePaths: [],
          autoProceed: false,
          timeoutSeconds: 1800,
          envOverrides: {},
          prompt: "",
        },
      };

      const edge: WorkflowEdge = {
        id: "edge-1",
        source: "node-1",
        target: "node-2",
      };

      const workflow: Workflow = {
        _id: "wf-1",
        name: "Test Workflow",
        description: "A test workflow",
        isTemplate: false,
        nodes: [node],
        edges: [edge],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(workflow.nodes).toHaveLength(1);
      expect(workflow.edges).toHaveLength(1);
      expect(workflow.nodes[0].config.command).toBe("claude");
    });
  });

  describe("WorkflowNode.config", () => {
    it("should have all required config fields", () => {
      const config: NodeConfig = {
        command: "claude --dangerously-skip-permissions",
        workingDir: "/workspace",
        readPaths: ["/data/teams/test-team"],
        writePaths: ["/workspace/output"],
        autoProceed: false,
        timeoutSeconds: 1800,
        envOverrides: { ANTHROPIC_API_KEY: "test-key" },
        prompt: "Analyze the market research data and produce a summary report.",
      };

      expect(config.command).toBeDefined();
      expect(config.workingDir).toBeDefined();
      expect(config.readPaths).toBeDefined();
      expect(config.writePaths).toBeDefined();
      expect(config.autoProceed).toBeDefined();
      expect(config.timeoutSeconds).toBeDefined();
      expect(config.envOverrides).toBeDefined();
    });
  });

  describe("Run interface", () => {
    it("should have workflow snapshot and run nodes", () => {
      const nodeLog: RunNodeLog = {
        rawLogPath: "/logs/node-1.raw.log",
        cleanLogPath: "/logs/node-1.clean.log",
        exitCode: null,
        startedAt: null,
        finishedAt: null,
      };

      const runNode: RunNode = {
        id: "node-1",
        teamId: "team-1",
        teamSlug: "test-team",
        label: "Test Node",
        state: "PENDING",
        autoProceed: false,
        command: "claude --model sonnet",
        workingDir: "",
        timeoutSeconds: 1800,
        log: nodeLog,
        costUsd: 0,
        durationMs: 0,
      };

      const run: Run = {
        _id: "run-1",
        runId: "2026-03-23-001",
        workflowId: "wf-1",
        workflowSnapshot: {
          _id: "wf-1",
          name: "Test Workflow",
          description: "A test",
          isTemplate: false,
          nodes: [],
          edges: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        taskName: "task-abc123",
        state: "PENDING",
        workspaceRoot: "/data/runs/2026-03-23-001/workspace",
        nodes: [runNode],
        currentNodeIndex: 0,
        startedAt: null,
        finishedAt: null,
        createdAt: new Date(),
      };

      expect(run.runId).toBe("2026-03-23-001");
      expect(run.nodes).toHaveLength(1);
      expect(run.nodes[0].log).toBe(nodeLog);
      expect(run.workflowSnapshot.name).toBe("Test Workflow");
    });
  });

  describe("ErrorResponse", () => {
    it("should have required error and message fields", () => {
      const errorResp: ErrorResponse = {
        error: "TEAM_NOT_FOUND",
        message: "Team with slug 'test' not found",
      };
      expect(errorResp.error).toBeDefined();
      expect(errorResp.message).toBeDefined();
    });

    it("should allow optional details field", () => {
      const errorResp: ErrorResponse = {
        error: "VALIDATION_ERROR",
        message: "Invalid input",
        details: { field: "name", reason: "required" },
      };
      expect(errorResp.details).toBeDefined();
    });
  });

  describe("Socket.IO event interfaces", () => {
    it("should define RunStateEvent", () => {
      const event: RunStateEvent = {
        runId: "2026-03-23-001",
        state: "RUNNING",
      };
      expect(event.runId).toBeDefined();
      expect(event.state).toBeDefined();
    });

    it("should define RunNodeStateEvent", () => {
      const event: RunNodeStateEvent = {
        runId: "2026-03-23-001",
        nodeId: "node-1",
        state: "RUNNING",
      };
      expect(event.runId).toBeDefined();
      expect(event.nodeId).toBeDefined();
      expect(event.state).toBeDefined();
    });

    it("should define RunCompleteEvent", () => {
      const event: RunCompleteEvent = {
        runId: "2026-03-23-001",
        state: "COMPLETE",
      };
      expect(event.runId).toBeDefined();
      expect(event.state).toBe("COMPLETE");
    });

    it("should define PtyOutputEvent with source discriminator", () => {
      const ptyEvent: PtyOutputEvent = {
        nodeId: "node-1",
        source: "pty",
        data: "Hello from terminal",
      };
      const chatEvent: PtyOutputEvent = {
        nodeId: "node-1",
        source: "chat",
        data: "User message",
      };
      expect(ptyEvent.source).toBe("pty");
      expect(chatEvent.source).toBe("chat");
    });

    it("should define WorkspaceChangeEvent", () => {
      const event: WorkspaceChangeEvent = {
        runId: "2026-03-23-001",
        type: "add",
        path: "/workspace/output/result.md",
      };
      expect(["add", "change", "unlink"]).toContain(event.type);
    });

    it("should define ReconnectCatchupEvent", () => {
      const event: ReconnectCatchupEvent = {
        nodeId: "node-1",
        logOffset: 4096,
      };
      expect(event.nodeId).toBeDefined();
      expect(event.logOffset).toBe(4096);
    });
  });
});
