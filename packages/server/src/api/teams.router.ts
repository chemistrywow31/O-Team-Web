import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import path from "path";
import multer from "multer";
import { body, param, query } from "express-validator";
import type { Team } from "@o-team/shared";
import { TeamService } from "../services/team-service.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";
import { config } from "../config.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxMb * 1024 * 1024 },
});

const uploadMultiple = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxMb * 1024 * 1024 },
}).array("files", 50);

export const teamsRouter = Router();

/**
 * GET /teams - List all teams sorted by createdAt descending.
 */
teamsRouter.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const teams = await TeamService.getAll();
    res.json({ teams });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /teams - Create a new team from ZIP, Git, or local path.
 *
 * Supports multipart/form-data (ZIP upload) and application/json (git/local).
 * Field "source" determines the import method: "zip" | "git" | "local".
 */
teamsRouter.post(
  "/",
  upload.single("file"),
  body("name")
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage("Name must not exceed 200 characters"),
  body("gitUrl")
    .optional()
    .isURL({ protocols: ["https"], require_protocol: true })
    .withMessage("gitUrl must be a valid HTTPS URL"),
  body("localPath")
    .optional()
    .custom((value: string) => {
      if (!path.isAbsolute(value)) {
        throw new Error("localPath must be an absolute path");
      }
      return true;
    }),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const source = req.body.source as string | undefined;

      if (!source || !["zip", "git", "local"].includes(source)) {
        res.status(400).json({
          error: "VALIDATION_ERROR",
          message: "Invalid request",
          details: [
            {
              msg: "source must be one of: zip, git, local",
              param: "source",
              location: "body",
            },
          ],
        });
        return;
      }

      const customName = (req.body.name as string | undefined) || undefined;

      if (source === "zip") {
        if (!req.file) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: "Invalid request",
            details: [{ msg: "ZIP file is required", param: "file", location: "body" }],
          });
          return;
        }
        try {
          const team = await TeamService.createFromZip(
            req.file.buffer,
            req.file.originalname,
            customName,
          );
          res.status(201).json({ team });
        } catch (zipErr) {
          // If CLAUDE.md not found at root, try batch extraction (multi-team ZIP)
          if (
            zipErr instanceof ServiceError &&
            zipErr.message === "CLAUDE.md not found"
          ) {
            const batchResult = await TeamService.createBatchFromZip(
              req.file.buffer,
              req.file.originalname,
            );
            res.status(201).json(batchResult);
          } else {
            throw zipErr;
          }
        }
        return;
      }

      if (source === "git") {
        const gitUrl = req.body.gitUrl as string | undefined;
        if (!gitUrl) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: "Invalid request",
            details: [{ msg: "gitUrl is required", param: "gitUrl", location: "body" }],
          });
          return;
        }
        const team = await TeamService.createFromGit(gitUrl, customName);
        res.status(201).json({ team });
        return;
      }

      if (source === "local") {
        const localPath = req.body.localPath as string | undefined;
        if (!localPath) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: "Invalid request",
            details: [
              { msg: "localPath is required", param: "localPath", location: "body" },
            ],
          });
          return;
        }

        const batch = req.body.batch === true || req.body.batch === "true";
        if (batch) {
          const result = await TeamService.batchImportLocal(localPath);
          res.status(201).json(result);
          return;
        }

        // Auto-detect: try single team first, fallback to batch (like ZIP)
        try {
          const team = await TeamService.createFromLocal(localPath, customName);
          res.status(201).json({ team });
        } catch (localErr) {
          if (
            localErr instanceof ServiceError &&
            localErr.message === "Directory does not contain CLAUDE.md"
          ) {
            const result = await TeamService.batchImportLocal(localPath);
            res.status(201).json(result);
          } else {
            throw localErr;
          }
        }
        return;
      }
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }

      // Handle multer file size errors
      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        (err as { code: string }).code === "LIMIT_FILE_SIZE"
      ) {
        res.status(400).json({
          error: "ZIP_TOO_LARGE",
          message: `File size exceeds limit of ${config.uploadMaxMb}MB`,
        });
        return;
      }

      next(err);
    }
  },
);

/**
 * POST /teams/batch - Batch upload multiple ZIP files as separate teams.
 */
teamsRouter.post(
  "/batch",
  (req: Request, res: Response, next: NextFunction) => {
    uploadMultiple(req, res, (err) => {
      if (err) {
        if (
          err &&
          typeof err === "object" &&
          "code" in err &&
          (err as { code: string }).code === "LIMIT_FILE_SIZE"
        ) {
          res.status(400).json({
            error: "ZIP_TOO_LARGE",
            message: `File size exceeds limit of ${config.uploadMaxMb}MB`,
          });
          return;
        }
        next(err);
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        res.status(400).json({
          error: "VALIDATION_ERROR",
          message: "At least one ZIP file is required",
        });
        return;
      }

      const imported: Team[] = [];
      const errors: { name: string; error: string }[] = [];

      for (const file of files) {
        try {
          // Try single-team import first
          const team = await TeamService.createFromZip(
            file.buffer,
            file.originalname,
          );
          imported.push(team);
        } catch (singleErr) {
          // If CLAUDE.md not found, try batch extraction (ZIP with multiple team dirs)
          if (
            singleErr instanceof ServiceError &&
            singleErr.message === "CLAUDE.md not found"
          ) {
            try {
              const batchResult = await TeamService.createBatchFromZip(
                file.buffer,
                file.originalname,
              );
              imported.push(...batchResult.imported);
              errors.push(...batchResult.errors);
            } catch (batchErr) {
              const message = batchErr instanceof Error ? batchErr.message : String(batchErr);
              errors.push({ name: file.originalname, error: message });
            }
          } else {
            const message = singleErr instanceof Error ? singleErr.message : String(singleErr);
            errors.push({ name: file.originalname, error: message });
          }
        }
      }

      res.status(201).json({ imported, errors });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /teams/:teamId/asset - Lazy-load full content of a `.claude/` asset.
 *
 * Query params:
 *   - kind: "agent" | "skill" | "rule"
 *   - name: asset name as exposed in `claudeAssets.{kind}s[].name`
 */
teamsRouter.get(
  "/:teamId/asset",
  param("teamId").isMongoId().withMessage("teamId must be a valid ObjectId"),
  query("kind").isIn(["agent", "skill", "rule"]).withMessage("kind must be agent|skill|rule"),
  query("name").isString().notEmpty().withMessage("name is required"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const detail = await TeamService.getAsset(
        req.params.teamId as string,
        req.query.kind as "agent" | "skill" | "rule",
        req.query.name as string,
      );
      res.json({ asset: detail });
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
 * GET /teams/:teamId - Get team details with full CLAUDE.md content.
 */
teamsRouter.get(
  "/:teamId",
  param("teamId").isMongoId().withMessage("teamId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await TeamService.getById(req.params.teamId as string);
      res.json({ team });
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
 * DELETE /teams/:teamId - Delete a team and its filesystem artifacts.
 */
teamsRouter.delete(
  "/:teamId",
  param("teamId").isMongoId().withMessage("teamId must be a valid ObjectId"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await TeamService.deleteById(req.params.teamId as string);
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
