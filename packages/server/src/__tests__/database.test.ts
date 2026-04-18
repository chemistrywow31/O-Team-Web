import { describe, it, expect } from "vitest";
import { TeamModel } from "../models/team.model.js";
import { WorkflowModel } from "../models/workflow.model.js";
import { RunModel } from "../models/run.model.js";

describe("TeamModel schema", () => {
  it("validates required fields and rejects missing slug", () => {
    const doc = new TeamModel({
      name: "Test Team",
      // slug missing
      source: "local",
      fsPath: "/tmp/teams/test",
    });

    const err = doc.validateSync();
    expect(err).toBeDefined();
    expect(err!.errors).toHaveProperty("slug");
  });

  it("accepts valid Team document with all required fields", () => {
    const doc = new TeamModel({
      name: "Test Team",
      slug: "test-team",
      source: "zip",
      fsPath: "/tmp/teams/test-team",
      sourceMeta: { originalName: "test.zip" },
    });

    const err = doc.validateSync();
    expect(err).toBeUndefined();
  });

  it("schema has unique index on slug field", () => {
    const indexes = TeamModel.schema.indexes();
    const slugIndex = indexes.find(
      (idx: [Record<string, unknown>, Record<string, unknown>]) =>
        idx[0] && "slug" in idx[0],
    );
    expect(slugIndex).toBeDefined();
    expect(slugIndex![1]).toHaveProperty("unique", true);
  });

  it("rejects invalid source enum value", () => {
    const doc = new TeamModel({
      name: "Test",
      slug: "test",
      source: "invalid" as "zip",
      fsPath: "/tmp/test",
    });

    const err = doc.validateSync();
    expect(err).toBeDefined();
    expect(err!.errors).toHaveProperty("source");
  });
});

describe("WorkflowModel schema", () => {
  it("accepts embedded nodes array with WorkflowNode shape", () => {
    const doc = new WorkflowModel({
      name: "Test Workflow",
      description: "A test workflow",
      isTemplate: false,
      nodes: [
        {
          id: "node-1",
          teamId: "team-1",
          teamSlug: "team-one",
          label: "Step 1",
          position: { x: 100, y: 200 },
          config: {
            command: "echo hello",
            workingDir: "/tmp",
            readPaths: ["/src"],
            writePaths: ["/out"],
            autoProceed: true,
            timeoutSeconds: 600,
            envOverrides: { NODE_ENV: "test" },
          },
        },
      ],
      edges: [{ id: "edge-1", source: "node-1", target: "node-2" }],
    });

    const err = doc.validateSync();
    expect(err).toBeUndefined();
  });

  it("has isTemplate sparse index", () => {
    const indexes = WorkflowModel.schema.indexes();
    const templateIndex = indexes.find(
      (idx: [Record<string, unknown>, Record<string, unknown>]) =>
        idx[0] && "isTemplate" in idx[0],
    );
    expect(templateIndex).toBeDefined();
    expect(templateIndex![1]).toHaveProperty("sparse", true);
  });
});

describe("RunModel schema", () => {
  it("accepts embedded nodes array and workflowSnapshot subdocument", () => {
    const doc = new RunModel({
      runId: "2026-03-23-001",
      workflowId: "wf-1",
      workflowSnapshot: {
        name: "Snapshot WF",
        description: "snapshot",
        isTemplate: false,
        nodes: [],
        edges: [],
      },
      state: "PENDING",
      workspaceRoot: "/tmp/runs/2026-03-23-001/workspace",
      nodes: [
        {
          id: "node-1",
          teamId: "team-1",
          teamSlug: "team-one",
          label: "Step 1",
          state: "PENDING",
          log: {
            rawLogPath: "/tmp/logs/node-1.raw.log",
            cleanLogPath: "/tmp/logs/node-1.clean.log",
            exitCode: null,
            startedAt: null,
            finishedAt: null,
          },
        },
      ],
      currentNodeIndex: 0,
      startedAt: null,
      finishedAt: null,
    });

    const err = doc.validateSync();
    expect(err).toBeUndefined();
  });

  it("schema has unique index on runId field", () => {
    const indexes = RunModel.schema.indexes();
    const runIdIndex = indexes.find(
      (idx: [Record<string, unknown>, Record<string, unknown>]) =>
        idx[0] && "runId" in idx[0],
    );
    expect(runIdIndex).toBeDefined();
    expect(runIdIndex![1]).toHaveProperty("unique", true);
  });

  it("validates NodeState enum values - rejects invalid state", () => {
    const doc = new RunModel({
      runId: "2026-03-23-002",
      workflowId: "wf-1",
      workflowSnapshot: {
        name: "WF",
        description: "",
        isTemplate: false,
        nodes: [],
        edges: [],
      },
      state: "PENDING",
      workspaceRoot: "/tmp/runs/2026-03-23-002/workspace",
      nodes: [
        {
          id: "node-1",
          teamId: "team-1",
          teamSlug: "team-one",
          label: "Step 1",
          state: "INVALID_STATE" as "PENDING",
          log: {
            rawLogPath: "",
            cleanLogPath: "",
            exitCode: null,
            startedAt: null,
            finishedAt: null,
          },
        },
      ],
    });

    const err = doc.validateSync();
    expect(err).toBeDefined();
  });

  it("validates RunState enum values - rejects invalid state", () => {
    const doc = new RunModel({
      runId: "2026-03-23-003",
      workflowId: "wf-1",
      workflowSnapshot: {
        name: "WF",
        description: "",
        isTemplate: false,
        nodes: [],
        edges: [],
      },
      state: "INVALID_RUN_STATE" as "PENDING",
      workspaceRoot: "/tmp/runs",
      nodes: [],
    });

    const err = doc.validateSync();
    expect(err).toBeDefined();
    expect(err!.errors).toHaveProperty("state");
  });
});
