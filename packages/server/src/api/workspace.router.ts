import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { param, query } from "express-validator";
import { stat } from "fs/promises";
import { FileService } from "../services/file-service.js";
import { RunService } from "../services/run-service.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";

/**
 * Router for workspace file browsing and preview endpoints.
 * Provides directory tree scanning and file content retrieval for run workspaces.
 *
 * Routes:
 *   GET /:runId/workspace       - Scan workspace directory tree
 *   GET /:runId/workspace/file  - Read a specific file from the workspace
 */
export const workspaceRouter = Router({ mergeParams: true });

/**
 * GET /:runId/workspace - Get workspace directory tree for a run.
 *
 * Response 200: { tree: FileNode[] }
 * Response 404: { error: "RUN_NOT_FOUND", message: "..." }
 */
workspaceRouter.get(
  "/:runId/workspace",
  param("runId").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;

      // Load run
      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({
          error: "RUN_NOT_FOUND",
          message: "Run not found",
        });
        return;
      }

      // Check if workspace directory exists
      try {
        await stat(run.workspaceRoot);
      } catch {
        res.json({ tree: [] });
        return;
      }

      // Scan directory
      const tree = await FileService.scanDirectory(run.workspaceRoot, run.workspaceRoot);
      res.json({ tree });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /:runId/workspace/file - Read a file from the workspace.
 *
 * Query params:
 *   path: string (required) - Relative path from workspace root
 *
 * Response 200: WorkspaceFileResponse
 * Response 400: VALIDATION_ERROR | PATH_TRAVERSAL_DETECTED
 * Response 404: RUN_NOT_FOUND | FILE_NOT_FOUND
 */
workspaceRouter.get(
  "/:runId/workspace/file",
  param("runId").isString().notEmpty(),
  query("path").isString().notEmpty().withMessage("path query parameter is required"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runId = req.params.runId as string;
      const filePath = req.query.path as string;

      // Load run
      const run = await RunService.getRunById(runId);
      if (!run) {
        res.status(404).json({
          error: "RUN_NOT_FOUND",
          message: "Run not found",
        });
        return;
      }

      // Resolve and validate path
      let absolutePath: string;
      try {
        absolutePath = FileService.safeWorkspacePath(filePath, run.workspaceRoot);
      } catch (err) {
        if (err instanceof ServiceError && err.code === "PATH_TRAVERSAL_DETECTED") {
          res.status(400).json({
            error: "PATH_TRAVERSAL_DETECTED",
            message: err.message,
          });
          return;
        }
        throw err;
      }

      // Check file exists
      try {
        await stat(absolutePath);
      } catch {
        res.status(404).json({
          error: "FILE_NOT_FOUND",
          message: "File not found",
        });
        return;
      }

      // Detect MIME type and encoding
      const mimeType = await FileService.detectMimeType(absolutePath, run.workspaceRoot);
      const encoding = FileService.getEncoding(mimeType);

      // Read file content
      const fileResult = await FileService.readWorkspaceFile(absolutePath, mimeType, encoding);

      res.json({
        path: filePath,
        mimeType,
        encoding,
        content: fileResult.content,
        size: fileResult.size,
        ...(fileResult.truncated ? { truncated: true, originalSize: fileResult.originalSize } : {}),
      });
    } catch (err) {
      next(err);
    }
  },
);
