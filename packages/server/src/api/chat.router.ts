import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { body, param } from "express-validator";
import type { RunNode } from "@o-team/shared";
import { RunService } from "../services/run-service.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";
import { workflowRunner } from "../runner/workflow-runner.js";
import { chatPtyManager } from "../runner/chat-pty-manager.js";

/**
 * Chat router for sending messages and follow-up prompts to paused nodes.
 * In the chat-first model, follow-up prompts spawn new `claude -p` processes.
 * Mounted on /runs with mergeParams: true to access :runId and :nodeId from parent.
 */
export const chatRouter = Router({ mergeParams: true });

/**
 * POST /runs/:runId/nodes/:nodeId/chat - Send a message to a paused node.
 *
 * Body: { message: string }
 * - If message (trimmed) === "/approve": triggers workflowRunner.approveNode
 * - Otherwise: spawns a new `claude -p` process with the message as prompt
 *
 * Response 200: { sent: true }
 * Response 400: VALIDATION_ERROR | NODE_NOT_PAUSED
 * Response 404: RUN_NOT_FOUND | NODE_NOT_FOUND
 */
chatRouter.post(
  "/:runId/nodes/:nodeId/chat",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  body("message")
    .isString()
    .notEmpty()
    .withMessage("Message is required")
    .isLength({ max: 10000 })
    .withMessage("Message must not exceed 10000 characters"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const message = req.body.message as string;

      // Look up run
      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({
          error: "RUN_NOT_FOUND",
          message: "Run not found",
        });
        return;
      }

      // Find node
      const node = (run.nodes as RunNode[]).find((n) => n.id === nodeId);
      if (!node) {
        res.status(404).json({
          error: "NODE_NOT_FOUND",
          message: "Node not found",
        });
        return;
      }

      // Check node is paused for review
      if (node.state !== "PAUSED_FOR_REVIEW") {
        res.status(400).json({
          error: "NODE_NOT_PAUSED",
          message: `Node ${nodeId} is not in PAUSED_FOR_REVIEW state (current: ${node.state})`,
        });
        return;
      }

      // Check if trimmed message is the /approve command (case-sensitive)
      if (message.trim() === "/approve") {
        await workflowRunner.approveNode(runId, nodeId);
        res.json({ sent: true });
        return;
      }

      // Send as follow-up prompt (spawns new claude -p process)
      await workflowRunner.followUpPrompt(runId, nodeId, message);
      res.json({ sent: true });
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
 * POST /runs/:runId/nodes/:nodeId/prompt - Send a follow-up prompt to a paused node.
 *
 * Spawns a new `claude -p` process with the given prompt. The node must be PAUSED_FOR_REVIEW.
 * Response streams back via Socket.IO chat:message and chat:complete events.
 *
 * Body: { prompt: string }
 * Response 200: { sent: true }
 * Response 400: NODE_NOT_PAUSED | VALIDATION_ERROR
 * Response 404: RUN_NOT_FOUND | NODE_NOT_FOUND
 */
chatRouter.post(
  "/:runId/nodes/:nodeId/prompt",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  body("prompt")
    .isString()
    .notEmpty()
    .withMessage("Prompt is required")
    .isLength({ max: 50000 })
    .withMessage("Prompt must not exceed 50000 characters"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;
      const prompt = req.body.prompt as string;

      // Validate run exists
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

      // Delegate to WorkflowRunner
      await workflowRunner.followUpPrompt(runId, nodeId, prompt);
      res.json({ sent: true });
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
 * POST /runs/:runId/nodes/:nodeId/cancel-prompt - Cancel an in-progress follow-up prompt.
 *
 * Kills the active chatPtyManager session for the node without changing the node state.
 * The node remains in PAUSED_FOR_REVIEW so the user can send a new prompt.
 *
 * Response 200: { cancelled: true } when session existed and was killed
 * Response 200: { cancelled: false } when no session existed (no-op)
 * Response 400: NODE_NOT_PAUSED
 * Response 404: RUN_NOT_FOUND | NODE_NOT_FOUND
 */
chatRouter.post(
  "/:runId/nodes/:nodeId/cancel-prompt",
  param("runId").isString().notEmpty(),
  param("nodeId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const nodeId = req.params.nodeId as string;

      // Look up run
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

      // Validate node is in PAUSED_FOR_REVIEW state
      if (node.state !== "PAUSED_FOR_REVIEW") {
        res.status(400).json({
          error: "NODE_NOT_PAUSED",
          message: `Node ${nodeId} is not in PAUSED_FOR_REVIEW state (current: ${node.state})`,
        });
        return;
      }

      // Kill session if active
      if (chatPtyManager.hasSession(runId, nodeId)) {
        await chatPtyManager.killChat(runId, nodeId);
        res.json({ cancelled: true });
      } else {
        res.json({ cancelled: false });
      }
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);
