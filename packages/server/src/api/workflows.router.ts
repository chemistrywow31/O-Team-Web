import { Router } from "express";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import { body, param, query } from "express-validator";
import { WorkflowService } from "../services/workflow-service.js";
import { PromptGenService } from "../services/prompt-gen-service.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";

export const workflowsRouter = Router();

/**
 * GET /workflows - List all workflows, optionally filtered by isTemplate.
 */
workflowsRouter.get(
  "/",
  query("isTemplate").optional().isBoolean().withMessage("isTemplate must be a boolean"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filter: { isTemplate?: boolean } = {};
      if (req.query.isTemplate !== undefined) {
        filter.isTemplate = req.query.isTemplate === "true";
      }
      const workflows = await WorkflowService.getAll(filter);
      res.json({ workflows });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /workflows - Create a new workflow.
 */
workflowsRouter.post(
  "/",
  body("name").isString().notEmpty().trim().isLength({ max: 200 }).withMessage("Name must not exceed 200 characters"),
  body("description").optional().isString(),
  body("isTemplate").optional().isBoolean(),
  body("nodes").isArray().withMessage("nodes must be an array"),
  body("edges").isArray().withMessage("edges must be an array"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflow = await WorkflowService.create(req.body);
      res.status(201).json({ workflow });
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
 * POST /workflows/import - Import a workflow from YAML content.
 *
 * Accepts YAML string in request body (Content-Type: text/yaml, application/x-yaml, or text/plain).
 * Validates YAML schema, resolves team slugs, returns preview with unresolvedTeams.
 */
workflowsRouter.post(
  "/import",
  express.text({ type: ["text/yaml", "application/x-yaml", "text/plain"] }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const yamlContent = typeof req.body === "string" ? req.body : "";
      if (!yamlContent.trim()) {
        res.status(400).json({ error: "EMPTY_BODY", message: "Request body must contain YAML content" });
        return;
      }
      const result = await WorkflowService.importYaml(yamlContent);
      res.json({
        name: result.name,
        description: result.description,
        nodes: result.nodes,
        edges: result.edges,
        unresolvedTeams: result.unresolvedTeams,
      });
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
 * POST /workflows/:workflowId/generate-prompts - Generate AI prompts for workflow nodes.
 *
 * Accepts optional { nodeIds?: string[], objective?: string }.
 * If nodeIds is omitted, generates for all nodes with empty prompts.
 * Returns { prompts: Array<{ nodeId: string, prompt: string }> }.
 */
workflowsRouter.post(
  "/:workflowId/generate-prompts",
  param("workflowId").isMongoId().withMessage("workflowId must be a valid ObjectId"),
  body("nodeIds").optional().isArray().withMessage("nodeIds must be an array"),
  body("nodeIds.*").optional().isString().withMessage("Each nodeId must be a string"),
  body("objective").optional().isString().trim().withMessage("objective must be a string"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflowId = req.params.workflowId as string;
      const { nodeIds, objective } = req.body;
      const prompts = await PromptGenService.generatePrompts(workflowId, nodeIds, objective);
      res.json({ prompts });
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
 * GET /workflows/:workflowId/export - Export a workflow as YAML file.
 *
 * Returns YAML with Content-Type application/x-yaml and Content-Disposition attachment header.
 */
workflowsRouter.get(
  "/:workflowId/export",
  param("workflowId").isMongoId().withMessage("workflowId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflowId = req.params.workflowId as string;
      const { yaml: yamlString, slug } = await WorkflowService.exportYaml(workflowId);
      res.set("Content-Type", "application/x-yaml");
      res.set("Content-Disposition", `attachment; filename="${slug}.yaml"`);
      res.send(yamlString);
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
 * GET /workflows/:workflowId - Get a single workflow by ID.
 */
workflowsRouter.get(
  "/:workflowId",
  param("workflowId").isMongoId().withMessage("workflowId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflowId = req.params.workflowId as string;
      const workflow = await WorkflowService.getById(workflowId);
      res.json({ workflow });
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
 * PUT /workflows/:workflowId - Update a workflow.
 */
workflowsRouter.put(
  "/:workflowId",
  param("workflowId").isMongoId().withMessage("workflowId must be a valid ObjectId"),
  body("name").isString().notEmpty().trim().isLength({ max: 200 }).withMessage("Name must not exceed 200 characters"),
  body("description").optional().isString(),
  body("nodes").isArray().withMessage("nodes must be an array"),
  body("edges").isArray().withMessage("edges must be an array"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflowId = req.params.workflowId as string;
      const workflow = await WorkflowService.update(workflowId, req.body);
      res.json({ workflow });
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
 * DELETE /workflows/:workflowId - Delete a workflow.
 */
workflowsRouter.delete(
  "/:workflowId",
  param("workflowId").isMongoId().withMessage("workflowId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflowId = req.params.workflowId as string;
      await WorkflowService.deleteById(workflowId);
      res.status(204).send();
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);
