import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { query } from "express-validator";
import { validateRequest } from "../middleware/validate-request.js";
import { FsBrowseService } from "../services/fs-browse-service.js";

export const fsRouter = Router();

/**
 * GET /browse - Lists subdirectories of the given path.
 *
 * Query params:
 *   path (optional) - Absolute directory path to list. Defaults to home directory.
 *
 * Returns FsBrowseResponse: { currentPath, entries[] }
 */
fsRouter.get(
  "/browse",
  query("path")
    .optional()
    .isString()
    .custom((value: string) => {
      if (value.includes("..")) {
        throw new Error("Path must not contain ..");
      }
      return true;
    }),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await FsBrowseService.listDirectories(req.query.path as string | undefined);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);
