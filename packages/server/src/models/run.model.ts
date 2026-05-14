import { Schema, model } from "mongoose";
import type { Run } from "@o-team/shared";

const NODE_STATE_VALUES = [
  "PENDING",
  "RUNNING",
  "CHECKING",
  "PAUSED_FOR_REVIEW",
  "COMPLETE",
  "ERROR",
  "SKIPPED",
] as const;

const RUN_STATE_VALUES = [
  "PENDING",
  "RUNNING",
  "PAUSED",
  "COMPLETE",
  "ERROR",
  "CANCELLED",
] as const;

const runNodeLogSchema = new Schema(
  {
    rawLogPath: { type: String, default: "" },
    cleanLogPath: { type: String, default: "" },
    exitCode: { type: Number, default: null },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  { _id: false },
);

const EFFORT_ENUM = ["low", "medium", "high", "xhigh", "max"] as const;
const NODE_ERROR_KIND_VALUES = ["CONTEXT_OVERFLOW", "GENERIC"] as const;

const runNodeSchema = new Schema(
  {
    id: { type: String, required: true },
    // Chain (prompt) nodes do not have a team reference.
    nodeType: { type: String, enum: ["team", "prompt"], default: "team" },
    teamId: { type: String },
    teamSlug: { type: String },
    label: { type: String, required: true },
    state: {
      type: String,
      required: true,
      enum: NODE_STATE_VALUES,
      default: "PENDING",
    },
    autoProceed: { type: Boolean, default: false },
    command: { type: String, default: "" },
    workingDir: { type: String, default: "" },
    timeoutSeconds: { type: Number, default: 0 },
    log: { type: runNodeLogSchema, default: () => ({}) },
    costUsd: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    model: { type: String },
    effort: { type: String, enum: EFFORT_ENUM },
    prompt: { type: String },
    // Populated only when state === "ERROR".
    errorKind: { type: String, enum: NODE_ERROR_KIND_VALUES },
    errorMessage: { type: String },
  },
  { _id: false },
);

// Embedded workflow snapshot (full Workflow shape, no separate model)
const snapshotNodeConfigSchema = new Schema(
  {
    command: { type: String, default: "" },
    workingDir: { type: String, default: "" },
    readPaths: { type: [String], default: [] },
    writePaths: { type: [String], default: [] },
    autoProceed: { type: Boolean, default: false },
    timeoutSeconds: { type: Number, default: 0 },
    envOverrides: { type: Schema.Types.Mixed, default: {} },
    prompt: { type: String, default: "" },
    model: { type: String },
    effort: { type: String, enum: EFFORT_ENUM },
  },
  { _id: false },
);

const snapshotNodeSchema = new Schema(
  {
    id: { type: String, required: true },
    // Team references are absent on prompt-chain snapshots.
    teamId: { type: String },
    teamSlug: { type: String },
    label: { type: String, required: true },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
    config: { type: snapshotNodeConfigSchema, default: () => ({}) },
  },
  { _id: false },
);

const snapshotEdgeSchema = new Schema(
  {
    id: { type: String, required: true },
    source: { type: String, required: true },
    target: { type: String, required: true },
  },
  { _id: false },
);

const workflowSnapshotSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: "" },
    isTemplate: { type: Boolean, default: false },
    nodes: { type: [snapshotNodeSchema], default: [] },
    edges: { type: [snapshotEdgeSchema], default: [] },
  },
  { _id: false },
);

const resumedFromSchema = new Schema(
  {
    runId: { type: String, required: true },
    startNodeIndex: { type: Number, required: true },
  },
  { _id: false },
);

const runSchema = new Schema<Run>(
  {
    runId: { type: String, required: true },
    workflowId: { type: String },
    chainId: { type: String },
    sourceType: {
      type: String,
      enum: ["workflow", "chain"],
      default: "workflow",
    },
    taskName: { type: String, default: "" },
    initialInput: { type: String, default: "" },
    workflowSnapshot: { type: workflowSnapshotSchema, required: true },
    state: {
      type: String,
      required: true,
      enum: RUN_STATE_VALUES,
      default: "PENDING",
    },
    workspaceRoot: { type: String, required: true },
    nodes: { type: [runNodeSchema], default: [] },
    currentNodeIndex: { type: Number, default: 0 },
    resumedFrom: { type: resumedFromSchema, default: null },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

runSchema.index({ runId: 1 }, { unique: true });
runSchema.index({ workflowId: 1 });
runSchema.index({ state: 1 });

export const RunModel = model<Run>("Run", runSchema);
