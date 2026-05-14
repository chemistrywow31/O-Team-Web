import { Schema, model } from "mongoose";
import type { Schedule } from "@o-team/shared";

const scheduleSchema = new Schema<Schedule>(
  {
    workflowId: { type: String, required: true },
    name: { type: String, required: true },
    cronExpression: { type: String, required: true },
    timezone: { type: String, default: "" },
    mode: {
      type: String,
      enum: ["full-auto", "step-by-step"],
      default: "full-auto",
    },
    initialInput: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
    lastRunAt: { type: Date, default: null },
    lastRunId: { type: String, default: null },
    nextRunAt: { type: Date, default: null },
  },
  { timestamps: true },
);

scheduleSchema.index({ workflowId: 1 });
scheduleSchema.index({ enabled: 1, nextRunAt: 1 });

export const ScheduleModel = model<Schedule>("Schedule", scheduleSchema);
