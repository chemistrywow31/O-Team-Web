import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { body, param, query } from "express-validator";
import path from "path";
import { promises as fsPromises } from "fs";
import type { RunNode } from "@o-team/shared";
import { RunService } from "../services/run-service.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";
import { workflowRunner } from "../runner/workflow-runner.js";
import { readLog } from "../services/log-service.js";
import { logger } from "../logger.js";

export const runsRouter = Router();

/**
 * POST /runs - Create a new run for a workflow.
 *
 * Body: { workflowId: string, mode?: "full-auto" | "step-by-step" }
 * Response 201: { run: Run }
 */
runsRouter.post(
  "/",
  body("workflowId").isString().notEmpty().withMessage("workflowId is required"),
  body("mode")
    .optional()
    .isIn(["full-auto", "step-by-step"])
    .withMessage("mode must be 'full-auto' or 'step-by-step'"),
  body("taskName")
    .optional()
    .isString()
    .withMessage("taskName must be a string"),
  body("resumeFromRunId")
    .optional()
    .isString()
    .withMessage("resumeFromRunId must be a string"),
  body("startNodeIndex")
    .optional()
    .isInt({ min: 0 })
    .toInt()
    .withMessage("startNodeIndex must be a non-negative integer"),
  body("initialInput")
    .optional()
    .isString()
    .isLength({ max: 20000 })
    .withMessage("initialInput must be a string up to 20k chars"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId, mode, taskName, resumeFromRunId, startNodeIndex, initialInput } = req.body;
      const run = await RunService.createRun(
        workflowId,
        mode || "step-by-step",
        taskName,
        resumeFromRunId,
        startNodeIndex,
        initialInput,
      );
      // Fire-and-forget: start the runner in background while returning 201 immediately
      void workflowRunner.start(run.runId).catch((err: unknown) => {
        logger.error("Runner start failed", { runId: run.runId, error: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined });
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
 * GET /runs - List runs with optional filters and pagination.
 *
 * Query params:
 *   workflowId: string (optional) - filter by workflow
 *   state: RunState (optional) - filter by run state
 *   limit: number (optional, 1-100, default 20) - page size
 *   offset: number (optional, min 0, default 0) - skip count
 *
 * Response 200: { runs: Run[], total: number }
 * Response 400: { error: "VALIDATION_ERROR", message: "..." }
 */
runsRouter.get(
  "/",
  query("workflowId").optional().isString(),
  query("state")
    .optional()
    .isIn(["PENDING", "RUNNING", "PAUSED", "COMPLETE", "ERROR", "CANCELLED"]),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .toInt()
    .withMessage("Limit must be a positive integer not exceeding 100"),
  query("offset")
    .optional()
    .isInt({ min: 0 })
    .toInt()
    .withMessage("Offset must be non-negative"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { workflowId, state, limit, offset } = req.query;
      const result = await RunService.queryRuns({
        workflowId: workflowId as string | undefined,
        state: state as string | undefined,
        limit: typeof limit === "number" ? limit : undefined,
        offset: typeof offset === "number" ? offset : undefined,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /runs/:runId - Get a run by its runId.
 *
 * Response 200: { run: Run }
 * Response 404: { error: "RUN_NOT_FOUND", message: "..." }
 */
runsRouter.get(
  "/:runId",
  param("runId").isString().notEmpty().withMessage("runId is required"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({
          error: "RUN_NOT_FOUND",
          message: "Run not found",
        });
        return;
      }
      res.json({ run });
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
 * POST /runs/:runId/nodes/:nodeId/approve - Approve a PAUSED_FOR_REVIEW node.
 *
 * Response 200: { run: Run }
 * Response 400: { error: "NODE_NOT_PAUSED", message: "..." }
 * Response 404: { error: "RUN_NOT_FOUND", message: "..." } | { error: "NODE_NOT_FOUND", message: "..." }
 */
runsRouter.post(
  "/:runId/nodes/:nodeId/approve",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const run = await workflowRunner.approveNode(runId, nodeId);
      res.json({ run });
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
 * POST /runs/:runId/nodes/:nodeId/rerun - Rerun an ERROR/COMPLETE/PAUSED_FOR_REVIEW node.
 *
 * Response 200: { run: Run }
 * Response 400: { error: "INVALID_NODE_STATE", message: "..." }
 * Response 404: { error: "RUN_NOT_FOUND", message: "..." } | { error: "NODE_NOT_FOUND", message: "..." }
 */
runsRouter.post(
  "/:runId/nodes/:nodeId/rerun",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const run = await workflowRunner.rerunNode(runId, nodeId);
      res.json({ run });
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
 * POST /runs/:runId/cancel - Cancel an active run.
 *
 * Response 200: { run: Run }
 * Response 400: { error: "RUN_NOT_ACTIVE", message: "..." }
 * Response 404: { error: "RUN_NOT_FOUND", message: "..." }
 */
runsRouter.post(
  "/:runId/cancel",
  param("runId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const run = await workflowRunner.cancel(runId);
      res.json({ run });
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
 * DELETE /runs/:runId - Delete a run and its workspace.
 *
 * Only allowed for terminal states (COMPLETE, ERROR, CANCELLED).
 * Response 200: { deleted: true }
 * Response 400: { error: "RUN_NOT_TERMINAL", message: "..." }
 * Response 404: { error: "RUN_NOT_FOUND", message: "..." }
 */
runsRouter.delete(
  "/:runId",
  param("runId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      await RunService.deleteRun(runId);
      res.json({ deleted: true });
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
 * GET /runs/:runId/nodes/:nodeId/log - Get node log content with pagination.
 *
 * Query params:
 *   type: "clean" | "raw" (default: "clean")
 *   offset: number (default: 0)
 *   limit: number (default: 10000)
 *
 * Response 200: { content: string, totalBytes: number, offset: number }
 * Response 404: { error: "RUN_NOT_FOUND" } | { error: "NODE_NOT_FOUND" }
 */
runsRouter.get(
  "/:runId/nodes/:nodeId/log",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  query("type").optional().isIn(["clean", "raw"]),
  query("offset").optional().isInt({ min: 0 }).toInt(),
  query("limit").optional().isInt({ min: 1 }).toInt(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const logType = (req.query.type as string) || "clean";
      const offset = typeof req.query.offset === "number" ? req.query.offset : 0;
      const limit = typeof req.query.limit === "number" ? req.query.limit : 10000;

      // Load run
      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({ error: "RUN_NOT_FOUND", message: "Run not found" });
        return;
      }

      // Find node
      const node = (run.nodes as RunNode[]).find((n) => n.id === nodeId);
      if (!node) {
        res.status(404).json({ error: "NODE_NOT_FOUND", message: "Node not found" });
        return;
      }

      // Determine log path
      const logPath = logType === "raw" ? node.log.rawLogPath : node.log.cleanLogPath;

      // Read log
      const result = await readLog(logPath, offset, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /runs/:runId/nodes/:nodeId/output - Read node output.md content.
 *
 * Returns { content: string } when output.md exists, { content: null } otherwise.
 *
 * Response 200: { content: string | null }
 * Response 404: { error: "RUN_NOT_FOUND" } | { error: "NODE_NOT_FOUND" }
 */
runsRouter.get(
  "/:runId/nodes/:nodeId/output",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;

      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({ error: "RUN_NOT_FOUND", message: "Run not found" });
        return;
      }

      const node = (run.nodes as RunNode[]).find((n) => n.id === nodeId);
      if (!node) {
        res.status(404).json({ error: "NODE_NOT_FOUND", message: "Node not found" });
        return;
      }

      const outputPath = path.join(node.workingDir, runId, "output.md");
      try {
        const content = await fsPromises.readFile(outputPath, "utf-8");
        res.json({ content });
      } catch {
        res.json({ content: null });
      }
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /runs/:runId/nodes/:nodeId/output - Write node output.md content.
 *
 * Only allowed when node is in PAUSED_FOR_REVIEW state.
 *
 * Body: { content: string }
 * Response 200: { written: true, path: string }
 * Response 404: { error: "RUN_NOT_FOUND" } | { error: "NODE_NOT_FOUND" }
 * Response 409: { error: "NODE_NOT_PAUSED", message: "..." }
 */
runsRouter.put(
  "/:runId/nodes/:nodeId/output",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  body("content").isString().notEmpty().withMessage("content is required"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const { content } = req.body;

      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({ error: "RUN_NOT_FOUND", message: "Run not found" });
        return;
      }

      const node = (run.nodes as RunNode[]).find((n) => n.id === nodeId);
      if (!node) {
        res.status(404).json({ error: "NODE_NOT_FOUND", message: "Node not found" });
        return;
      }

      if (node.state !== "PAUSED_FOR_REVIEW") {
        res.status(409).json({
          error: "NODE_NOT_PAUSED",
          message: "Node must be in PAUSED_FOR_REVIEW state to edit output",
        });
        return;
      }

      const outputDir = path.join(node.workingDir, runId);
      await fsPromises.mkdir(outputDir, { recursive: true });
      const outputPath = path.join(outputDir, "output.md");
      await fsPromises.writeFile(outputPath, content, "utf-8");
      res.json({ written: true, path: outputPath });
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
 * POST /runs/:runId/nodes/:nodeId/skip - Skip a PAUSED_FOR_REVIEW node.
 *
 * Delegates to WorkflowRunner.skipNode which transitions the node to SKIPPED,
 * copies input.md as pass-through to the next node, and advances the pipeline.
 *
 * Response 200: { run: Run }
 * Response 400: { error: "NODE_NOT_PAUSED", message: "..." }
 */
runsRouter.post(
  "/:runId/nodes/:nodeId/skip",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const run = await workflowRunner.skipNode(runId, nodeId);
      res.json({ run });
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
 * GET /runs/:runId/nodes/:nodeId/prompt - Get the assembled prompt for a node.
 *
 * Returns the prompt.md content that was sent to claude -p.
 * Returns { content: null } if prompt.md does not exist (e.g., old runs).
 *
 * Response 200: { content: string | null }
 * Response 404: { error: "RUN_NOT_FOUND" } | { error: "NODE_NOT_FOUND" }
 */
runsRouter.get(
  "/:runId/nodes/:nodeId/prompt",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;

      // Load run
      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({ error: "RUN_NOT_FOUND", message: "Run not found" });
        return;
      }

      // Find node
      const node = (run.nodes as RunNode[]).find((n) => n.id === nodeId);
      if (!node) {
        res.status(404).json({ error: "NODE_NOT_FOUND", message: "Node not found" });
        return;
      }

      // Read prompt.md from node's run-scoped directory
      const promptPath = path.join(node.workingDir, runId, "prompt.md");
      try {
        const content = await fsPromises.readFile(promptPath, "utf-8");
        res.json({ content });
      } catch {
        // File does not exist (old runs or no prompt)
        res.json({ content: null });
      }
    } catch (err) {
      next(err);
    }
  },
);
