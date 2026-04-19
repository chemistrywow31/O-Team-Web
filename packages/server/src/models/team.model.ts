import { Schema, model } from "mongoose";
import type { Team } from "@o-team/shared";

const teamSchema = new Schema<Team>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true },
    source: { type: String, required: true, enum: ["zip", "git", "local", "demo"] },
    sourceMeta: {
      originalName: { type: String },
      gitUrl: { type: String },
      localPath: { type: String },
    },
    fsPath: { type: String, required: true },
    claudeMdPreview: { type: String, default: "" },
    agentCount: { type: Number, default: 0 },
    entrySkill: { type: String, default: null },
  },
  { timestamps: true },
);

teamSchema.index({ slug: 1 }, { unique: true });

export const TeamModel = model<Team>("Team", teamSchema);
