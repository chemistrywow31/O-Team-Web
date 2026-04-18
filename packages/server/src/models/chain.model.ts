import { Schema, model } from "mongoose";
import type { PromptChain, ChainStep, EffortLevel } from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";

/**
 * Embedded step schema. Stored directly on the PromptChain document so all
 * chain data lives in Mongo — no filesystem counterpart.
 */
const stepSchema = new Schema<ChainStep>(
  {
    id: { type: String, required: true },
    title: { type: String, default: "" },
    prompt: { type: String, required: true },
    model: { type: String },
    effort: { type: String, enum: EFFORT_LEVELS as EffortLevel[] },
  },
  { _id: false },
);

interface PromptChainDocument extends Omit<PromptChain, "_id"> {
  steps: ChainStep[];
}

const chainSchema = new Schema<PromptChainDocument>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true },
    stepCount: { type: Number, default: 0 },
    steps: { type: [stepSchema], default: [] },
  },
  { timestamps: true },
);

chainSchema.index({ slug: 1 }, { unique: true });

// Keep stepCount in sync with steps.length so the list-projection view and the
// detail view can never disagree. Any direct `doc.stepCount = ...` assignment
// is overwritten before persist.
chainSchema.pre("save", function (next) {
  this.stepCount = Array.isArray(this.steps) ? this.steps.length : 0;
  next();
});

export const ChainModel = model<PromptChainDocument>("PromptChain", chainSchema);
