import { Schema, model } from "mongoose";
import type { Workflow } from "@o-team/shared";

const nodeConfigSchema = new Schema(
  {
    command: { type: String, default: "" },
    workingDir: { type: String, default: "" },
    readPaths: { type: [String], default: [] },
    writePaths: { type: [String], default: [] },
    autoProceed: { type: Boolean, default: false },
    timeoutSeconds: { type: Number, default: 1800 },
    envOverrides: { type: Schema.Types.Mixed, default: {} },
    prompt: { type: String, default: "" },
    model: { type: String },
    effort: { type: String, enum: ["low", "medium", "high", "xhigh", "max"] },
  },
  { _id: false },
);

const workflowNodeSchema = new Schema(
  {
    id: { type: String, required: true },
    teamId: { type: String, required: true },
    teamSlug: { type: String, required: true },
    label: { type: String, required: true },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
    config: { type: nodeConfigSchema, default: () => ({}) },
  },
  { _id: false },
);

const workflowEdgeSchema = new Schema(
  {
    id: { type: String, required: true },
    source: { type: String, required: true },
    target: { type: String, required: true },
  },
  { _id: false },
);

const workflowSchema = new Schema<Workflow>(
  {
    name: { type: String, required: true },
    description: { type: String, default: "" },
    isTemplate: { type: Boolean, default: false },
    nodes: { type: [workflowNodeSchema], default: [] },
    edges: { type: [workflowEdgeSchema], default: [] },
  },
  { timestamps: true },
);

workflowSchema.index({ isTemplate: 1 }, { sparse: true });

export const WorkflowModel = model<Workflow>("Workflow", workflowSchema);
