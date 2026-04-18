import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { body, param } from "express-validator";
import type { ChainStep, EffortLevel } from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import {
  ChainService,
  ChainValidationError,
} from "../services/chain-service.js";
import { validateChainSteps } from "../services/chain-validator.js";
import { importPipelineYaml } from "../services/chain-importer.js";
import { RunService } from "../services/run-service.js";
import { workflowRunner } from "../runner/workflow-runner.js";
import { logger } from "../logger.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";

const EFFORT_SET = new Set<string>(EFFORT_LEVELS);

/**
 * Normalize an incoming step payload. Trims strings and drops invalid effort
 * values silently (so the client can pass through the server's current state).
 */
function normalizeIncomingStep(raw: {
  id?: string;
  title?: string;
  prompt?: string;
  model?: string | null;
  effort?: string | null;
}): ChainStep {
  const title = (raw.title ?? "").toString();
  const prompt = (raw.prompt ?? "").toString();
  const model =
    typeof raw.model === "string" && raw.model.trim() ? raw.model.trim() : undefined;
  const effort =
    typeof raw.effort === "string" && EFFORT_SET.has(raw.effort)
      ? (raw.effort as EffortLevel)
      : undefined;
  return { title, prompt, model, effort };
}

export const chainsRouter = Router();

/**
 * GET /chains - List all prompt chains (newest first).
 */
chainsRouter.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const chains = await ChainService.getAll();
    res.json({ chains });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /chains/validate - Dry-run validate a set of steps without persisting.
 *
 * NOTE: declared before /:chainId so Express does not route "validate" into the
 * ObjectId param validator.
 */
chainsRouter.post(
  "/validate",
  body("name").optional().isString(),
  body("steps").isArray().withMessage("steps must be an array"),
  body("steps.*.title").optional({ nullable: true }).isString(),
  body("steps.*.prompt").optional({ nullable: true }).isString(),
  body("steps.*.model").optional({ nullable: true }).isString(),
  body("steps.*.effort")
    .optional({ nullable: true })
    .isIn([...EFFORT_LEVELS, ""]),
  validateRequest,
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, steps } = req.body as {
        name?: string;
        steps: Parameters<typeof normalizeIncomingStep>[0][];
      };
      const normalized = (steps ?? []).map(normalizeIncomingStep);
      // Dry-run validation: don't block on missing name — that's the save-path
      // check. Live feedback in the editor/import dialog stays quiet.
      const result = validateChainSteps((name ?? "").toString(), normalized, {
        requireName: false,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /chains/import - Parse a pipeline YAML, validate, and create a chain.
 *
 * NOTE: declared before /:chainId for the same reason as /validate.
 *
 * Body: { yaml: string, name?: string, dryRun?: boolean }
 * - When dryRun is true: returns { name, steps, validation } without persisting.
 *   Use this for live validation while the user is pasting / editing.
 * - Otherwise: if validation has issues, responds 400 with the full validation
 *   result so the UI can render issues inline. On success returns 201 { chain }.
 */
chainsRouter.post(
  "/import",
  body("yaml").isString().isLength({ min: 1 }).withMessage("yaml is required"),
  body("name").optional().isString(),
  body("dryRun").optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { yaml, name, dryRun } = req.body as {
        yaml: string;
        name?: string;
        dryRun?: boolean;
      };

      const parsed = importPipelineYaml(yaml, name);

      if (dryRun) {
        res.json(parsed);
        return;
      }

      if (!parsed.validation.ok) {
        res.status(400).json({
          error: "CHAIN_VALIDATION_FAILED",
          message: "Pasted YAML has blocking issues. Fix them and retry.",
          details: {
            name: parsed.name,
            steps: parsed.steps,
            validation: parsed.validation,
          },
        });
        return;
      }

      const chain = await ChainService.create(parsed.name, parsed.steps);
      res.status(201).json({ chain, warnings: parsed.validation.warnings });
    } catch (err) {
      if (err instanceof ChainValidationError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
          details: err.issues,
        });
        return;
      }
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * POST /chains/:chainId/runs - Start executing a prompt chain.
 *
 * Body: { mode?: "full-auto" | "step-by-step", taskName?: string }
 * Response 201: { run: Run } — runner is kicked off fire-and-forget.
 */
chainsRouter.post(
  "/:chainId/runs",
  param("chainId").isMongoId().withMessage("chainId must be a valid ObjectId"),
  body("mode")
    .optional()
    .isIn(["full-auto", "step-by-step"])
    .withMessage("mode must be 'full-auto' or 'step-by-step'"),
  body("taskName").optional().isString(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { mode, taskName } = req.body as {
        mode?: "full-auto" | "step-by-step";
        taskName?: string;
      };
      const run = await RunService.createRunFromChain(
        req.params.chainId as string,
        mode || "full-auto",
        taskName,
      );
      void workflowRunner.start(run.runId).catch((err: unknown) => {
        logger.error("Chain runner start failed", {
          runId: run.runId,
          error: err instanceof Error ? err.message : String(err),
          stack: err instanceof Error ? err.stack : undefined,
        });
      });
      res.status(201).json({ run });
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * GET /chains/:chainId - Get chain detail including parsed steps and raw markdown.
 */
chainsRouter.get(
  "/:chainId",
  param("chainId").isMongoId().withMessage("chainId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const chain = await ChainService.getById(req.params.chainId as string);
      res.json({ chain });
    } catch (err) {
      if (err instanceof ChainValidationError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
          details: err.issues,
        });
        return;
      }
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * GET /chains/:chainId/download - Download raw chain.md (CLI-compatible).
 */
chainsRouter.get(
  "/:chainId/download",
  param("chainId").isMongoId().withMessage("chainId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { slug, markdown } = await ChainService.readRawMarkdown(
        req.params.chainId as string,
      );
      // slug already passes /^[a-z0-9][a-z0-9-]*$/ (enforced at creation time
      // by slugify), but we strip quotes/CRLF anyway to prevent header
      // injection if the invariant is ever loosened.
      const safeSlug = slug.replace(/[^a-z0-9-]/gi, "-");
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeSlug}.md"`,
      );
      res.send(markdown);
    } catch (err) {
      if (err instanceof ChainValidationError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
          details: err.issues,
        });
        return;
      }
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * POST /chains - Create a new prompt chain.
 * Body: { name: string, steps: [{ title: string, prompt: string }] }
 */
chainsRouter.post(
  "/",
  body("name").isString().trim().isLength({ min: 1, max: 200 }),
  body("steps").isArray({ min: 1 }).withMessage("steps must be a non-empty array"),
  body("steps.*.title").optional({ nullable: true }).isString(),
  body("steps.*.prompt").isString(),
  body("steps.*.model")
    .optional({ nullable: true })
    .isString()
    .withMessage("model must be a string"),
  body("steps.*.effort")
    .optional({ nullable: true })
    .isIn([...EFFORT_LEVELS, ""])
    .withMessage(`effort must be one of ${EFFORT_LEVELS.join(", ")}`),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, steps } = req.body as {
        name: string;
        steps: Parameters<typeof normalizeIncomingStep>[0][];
      };
      const normalized = steps.map(normalizeIncomingStep);
      const chain = await ChainService.create(name, normalized);
      res.status(201).json({ chain });
    } catch (err) {
      if (err instanceof ChainValidationError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
          details: err.issues,
        });
        return;
      }
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * PUT /chains/:chainId - Replace chain name and steps.
 */
chainsRouter.put(
  "/:chainId",
  param("chainId").isMongoId().withMessage("chainId must be a valid ObjectId"),
  body("name").optional().isString().trim().isLength({ max: 200 }),
  body("steps").isArray({ min: 1 }).withMessage("steps must be a non-empty array"),
  body("steps.*.title").optional({ nullable: true }).isString(),
  body("steps.*.prompt").isString(),
  body("steps.*.model")
    .optional({ nullable: true })
    .isString()
    .withMessage("model must be a string"),
  body("steps.*.effort")
    .optional({ nullable: true })
    .isIn([...EFFORT_LEVELS, ""])
    .withMessage(`effort must be one of ${EFFORT_LEVELS.join(", ")}`),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, steps } = req.body as {
        name?: string;
        steps: Parameters<typeof normalizeIncomingStep>[0][];
      };
      const normalized = steps.map(normalizeIncomingStep);
      const chain = await ChainService.update(
        req.params.chainId as string,
        name ?? "",
        normalized,
      );
      res.json({ chain });
    } catch (err) {
      if (err instanceof ChainValidationError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
          details: err.issues,
        });
        return;
      }
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/**
 * DELETE /chains/:chainId - Remove chain document.
 */
chainsRouter.delete(
  "/:chainId",
  param("chainId").isMongoId().withMessage("chainId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await ChainService.deleteById(req.params.chainId as string);
      res.status(204).send();
    } catch (err) {
      if (err instanceof ChainValidationError) {
        res.status(err.status).json({
          error: err.code,
          message: err.message,
          details: err.issues,
        });
        return;
      }
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

