import type {
  PromptChain,
  PromptChainDetail,
  ChainStep,
  EffortLevel,
} from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import { ChainModel } from "../models/chain.model.js";
import { slugify } from "../utils/slug.js";
import { ServiceError } from "../utils/service-error.js";
import {
  computeStepId,
  extractNodeRefs,
} from "./chain-utils.js";
import {
  validateChainSteps,
  type ValidationMessage,
} from "./chain-validator.js";

// Re-export shared helpers for backward compatibility with existing tests and router.
export { computeStepId, extractNodeRefs } from "./chain-utils.js";

/**
 * Thrown when chain validation fails during create/update. Carries the structured
 * issues so the router can serialize them in a 400 response for the UI to render.
 */
export class ChainValidationError extends ServiceError {
  constructor(public issues: ValidationMessage[]) {
    super(
      "CHAIN_VALIDATION_FAILED",
      `Chain validation failed: ${issues.length} issue(s)`,
      400,
    );
    this.name = "ChainValidationError";
  }
}

const MAX_SLUG_SUFFIX = 99;
const EFFORT_SET = new Set<EffortLevel>(EFFORT_LEVELS);

async function generateUniqueChainSlug(baseName: string): Promise<string> {
  const baseSlug = slugify(baseName);

  const existing = await ChainModel.findOne({ slug: baseSlug });
  if (!existing) return baseSlug;

  for (let i = 2; i <= MAX_SLUG_SUFFIX; i++) {
    const candidate = `${baseSlug}-${i}`;
    if (!(await ChainModel.findOne({ slug: candidate }))) return candidate;
  }
  throw new Error("Could not generate unique chain slug");
}

/**
 * Serialize chain steps to a CLI-compatible single-file format.
 *
 * Used by the `/chains/:id/download` endpoint and the `PromptChainDetail.markdown`
 * response field so clients and the CLI see the same textual representation,
 * even though the canonical storage is now the Mongo document.
 */
export function serializeChain(steps: ChainStep[]): string {
  return (
    steps
      .map((step, i) => {
        const title = step.title.trim() || String(i + 1);
        const body = step.prompt.trim();
        return `# ${title}\n\n${body}`;
      })
      .join("\n\n---\n\n") + "\n"
  );
}

/**
 * Parse a chain markdown string into steps.
 *
 * @internal Dead at runtime since storage moved to Mongo. Retained for the
 * round-trip test in `chain-serialize.test.ts` and as a utility for any future
 * "paste raw markdown" import path (the YAML importer has its own parser).
 */
export function parseChain(markdown: string): ChainStep[] {
  let content = markdown;

  const trimmedLeft = content.replace(/^\s+/, "");
  if (trimmedLeft.startsWith("---")) {
    const rest = trimmedLeft.slice(3);
    const endIdx = rest.indexOf("\n---");
    if (endIdx !== -1) {
      const candidate = rest.slice(0, endIdx).trim();
      if (candidate && candidate.includes(":")) {
        content = rest.slice(endIdx + 4);
      }
    }
  }

  const sections = content
    .split(/\n---\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return sections.map((section, i) => {
    const lines = section.split("\n");
    let title = String(i + 1);
    let bodyLines = lines;

    for (let j = 0; j < lines.length; j++) {
      const line = lines[j].trim();
      if (line.length === 0) continue;
      if (line.startsWith("# ")) {
        title = line.slice(2).trim() || String(i + 1);
        bodyLines = lines.slice(j + 1);
      }
      break;
    }

    const prompt = bodyLines.join("\n").replace(/^\s+|\s+$/g, "");
    return {
      id: computeStepId(i, title),
      title,
      prompt,
    };
  });
}

/**
 * Normalize incoming step input: drop empty prompts, recompute ids, sanitize
 * model/effort. Returns the persistable ChainStep shape.
 */
function normalizeSteps(steps: ChainStep[]): ChainStep[] {
  return (steps ?? [])
    .filter((s) => s && typeof s.prompt === "string" && s.prompt.trim().length > 0)
    .map((s, i) => {
      const title = (s.title ?? "").toString();
      const prompt = s.prompt.toString();
      const model =
        s.model && s.model.trim().length > 0 ? s.model.trim() : undefined;
      const effort =
        s.effort && EFFORT_SET.has(s.effort) ? s.effort : undefined;
      return {
        id: computeStepId(i, title),
        title,
        prompt,
        model,
        effort,
      };
    });
}

function toPromptChain(doc: {
  _id: unknown;
  name: string;
  slug: string;
  stepCount: number;
  createdAt: Date;
  updatedAt: Date;
}): PromptChain {
  return {
    _id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    stepCount: doc.stepCount,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toDetail(doc: {
  _id: unknown;
  name: string;
  slug: string;
  stepCount: number;
  steps: ChainStep[];
  createdAt: Date;
  updatedAt: Date;
}): PromptChainDetail {
  const steps = doc.steps ?? [];
  return {
    ...toPromptChain(doc),
    steps,
    markdown: serializeChain(steps),
  };
}

export class ChainService {
  /**
   * List chains (metadata only — `steps` is projected out for list performance
   * and payload size). Do NOT feed these into `toDetail()` — it expects steps
   * to be present. Use `getById` when you need full steps / markdown.
   */
  static async getAll(): Promise<PromptChain[]> {
    const docs = await ChainModel.find()
      .select({ steps: 0 })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map((d) =>
      toPromptChain(d as unknown as Parameters<typeof toPromptChain>[0]),
    );
  }

  static async getById(id: string): Promise<PromptChainDetail> {
    const doc = await ChainModel.findById(id).lean();
    if (!doc) throw new ServiceError("CHAIN_NOT_FOUND", "Chain not found", 404);
    return toDetail(doc as unknown as Parameters<typeof toDetail>[0]);
  }

  static async create(
    name: string,
    steps: ChainStep[],
  ): Promise<PromptChainDetail> {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new ServiceError("VALIDATION_ERROR", "name is required");
    }
    const normalized = normalizeSteps(steps);
    if (normalized.length === 0) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "At least one non-empty step is required",
      );
    }

    const validation = validateChainSteps(trimmedName, normalized);
    if (!validation.ok) {
      throw new ChainValidationError(validation.issues);
    }

    const slug = await generateUniqueChainSlug(trimmedName);

    const doc = await ChainModel.create({
      name: trimmedName,
      slug,
      stepCount: normalized.length,
      steps: normalized,
    });

    return toDetail(doc.toObject() as unknown as Parameters<typeof toDetail>[0]);
  }

  static async update(
    id: string,
    name: string,
    steps: ChainStep[],
  ): Promise<PromptChainDetail> {
    const doc = await ChainModel.findById(id);
    if (!doc) throw new ServiceError("CHAIN_NOT_FOUND", "Chain not found", 404);

    const trimmedName = (name ?? "").trim() || doc.name;
    const normalized = normalizeSteps(steps);
    if (normalized.length === 0) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        "At least one non-empty step is required",
      );
    }

    const validation = validateChainSteps(trimmedName, normalized);
    if (!validation.ok) {
      throw new ChainValidationError(validation.issues);
    }

    doc.name = trimmedName;
    doc.stepCount = normalized.length;
    doc.steps = normalized;
    await doc.save();

    return toDetail(doc.toObject() as unknown as Parameters<typeof toDetail>[0]);
  }

  static async deleteById(id: string): Promise<void> {
    const doc = await ChainModel.findById(id);
    if (!doc) throw new ServiceError("CHAIN_NOT_FOUND", "Chain not found", 404);
    await doc.deleteOne();
  }

  /**
   * Return the chain's CLI-compatible markdown. Built on demand from the stored
   * steps so the download endpoint stays byte-identical to what the editor sees.
   */
  static async readRawMarkdown(
    id: string,
  ): Promise<{ name: string; slug: string; markdown: string }> {
    const doc = await ChainModel.findById(id).lean();
    if (!doc) throw new ServiceError("CHAIN_NOT_FOUND", "Chain not found", 404);
    const steps = (doc.steps ?? []) as ChainStep[];
    return {
      name: doc.name,
      slug: doc.slug,
      markdown: serializeChain(steps),
    };
  }
}
