import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { query } from "express-validator";
import path from "path";
import { stat } from "fs/promises";
import { FileService } from "../services/file-service.js";
import { TeamModel } from "../models/team.model.js";
import { validateRequest } from "../middleware/validate-request.js";
import { config } from "../config.js";

/**
 * Router for generic file browsing and preview endpoints.
 * Supports browsing any allowed path — team directories or dataRoot subtrees —
 * without requiring an active run.
 *
 * Routes:
 *   GET /tree    - Scan a directory and return FileNode[]
 *   GET /content - Read a file and return WorkspaceFileResponse
 */
export const filesRouter = Router();

/**
 * Determine whether an absolute path is within an allowed root.
 *
 * Allowed roots are:
 *   1. config.dataRoot (any subdirectory of the data root)
 *   2. Any registered team's fsPath
 *
 * @param absPath - The resolved absolute path to check
 * @returns true if the path is allowed, false otherwise
 */
async function isAllowedPath(absPath: string): Promise<boolean> {
  const resolved = path.resolve(absPath);

  // Allow paths under dataRoot
  const resolvedDataRoot = path.resolve(config.dataRoot);
  if (
    resolved === resolvedDataRoot ||
    resolved.startsWith(resolvedDataRoot + path.sep)
  ) {
    return true;
  }

  // Allow paths under any registered team's fsPath
  const teams = await TeamModel.find({}, { fsPath: 1 }).lean().exec();
  return teams.some((t) => {
    const teamRoot = path.resolve(t.fsPath);
    return resolved === teamRoot || resolved.startsWith(teamRoot + path.sep);
  });
}

/**
 * GET /files/tree - Get directory tree for an allowed path.
 *
 * Query params:
 *   path: string (required) - Absolute directory path to scan
 *
 * Response 200: FileNode[]
 * Response 400: VALIDATION_ERROR
 * Response 403: FORBIDDEN_PATH
 * Response 404: DIRECTORY_NOT_FOUND | NOT_A_DIRECTORY
 */
filesRouter.get(
  "/tree",
  query("path").isString().notEmpty().withMessage("path query parameter is required"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dirPath = req.query.path as string;

      // Security: check path is under an allowed root
      const allowed = await isAllowedPath(dirPath);
      if (!allowed) {
        res.status(403).json({
          error: "FORBIDDEN_PATH",
          message: "Access to this path is not allowed",
        });
        return;
      }

      // Verify the path exists and is a directory
      let pathStat: Awaited<ReturnType<typeof stat>>;
      try {
        pathStat = await stat(dirPath);
      } catch {
        res.status(404).json({
          error: "DIRECTORY_NOT_FOUND",
          message: "Directory not found",
        });
        return;
      }

      if (!pathStat.isDirectory()) {
        res.status(404).json({
          error: "NOT_A_DIRECTORY",
          message: "Path is not a directory",
        });
        return;
      }

      const tree = await FileService.scanDirectory(dirPath, dirPath);
      res.json(tree);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /files/content - Read a file from an allowed path.
 *
 * Query params:
 *   path: string (required) - Absolute file path to read
 *
 * Response 200: WorkspaceFileResponse
 * Response 400: VALIDATION_ERROR
 * Response 403: FORBIDDEN_PATH
 * Response 404: FILE_NOT_FOUND | NOT_A_FILE
 */
filesRouter.get(
  "/content",
  query("path").isString().notEmpty().withMessage("path query parameter is required"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filePath = req.query.path as string;

      // Security: check path is under an allowed root
      const allowed = await isAllowedPath(filePath);
      if (!allowed) {
        res.status(403).json({
          error: "FORBIDDEN_PATH",
          message: "Access to this path is not allowed",
        });
        return;
      }

      // Verify the path exists and is a file
      let pathStat: Awaited<ReturnType<typeof stat>>;
      try {
        pathStat = await stat(filePath);
      } catch {
        res.status(404).json({
          error: "FILE_NOT_FOUND",
          message: "File not found",
        });
        return;
      }

      if (!pathStat.isFile()) {
        res.status(404).json({
          error: "NOT_A_FILE",
          message: "Path is not a file",
        });
        return;
      }

      // Use a dummy workspace root equal to the file's directory for API consistency
      // (detectMimeType only uses the file path, not the workspace root)
      const workspaceRoot = path.dirname(filePath);
      const mimeType = await FileService.detectMimeType(filePath, workspaceRoot);
      const encoding = FileService.getEncoding(mimeType);
      const fileResult = await FileService.readWorkspaceFile(filePath, mimeType, encoding);

      res.json({
        path: filePath,
        mimeType,
        encoding,
        content: fileResult.content,
        size: fileResult.size,
        ...(fileResult.truncated
          ? { truncated: true, originalSize: fileResult.originalSize }
          : {}),
      });
    } catch (err) {
      next(err);
    }
  },
);
