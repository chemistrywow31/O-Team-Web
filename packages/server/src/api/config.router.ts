import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { body } from "express-validator";
import { validateRequest } from "../middleware/validate-request.js";
import { ConfigService } from "../services/config-service.js";
import { DemoService } from "../services/demo-service.js";

export const configRouter = Router();

/**
 * GET / - Returns current application configuration.
 *
 * Returns ConfigResponse shape with apiKeyConfigured boolean (never the actual key).
 */
configRouter.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const response = await ConfigService.getConfigResponse();
    res.json(response);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /onboarding-status - Returns onboarding status for first-time user detection.
 *
 * Returns { needsOnboarding, teamCount, workflowCount }.
 * needsOnboarding is true when both teams and workflows are empty (fresh install).
 */
configRouter.get("/onboarding-status", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await ConfigService.getOnboardingStatus();
    res.json(status);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /load-demo - Loads demo teams and creates sample workflow.
 *
 * Calls DemoService.loadDemoTeams() and DemoService.createSampleWorkflow(),
 * returning the combined result for the onboarding frontend.
 */
configRouter.post("/load-demo", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { loaded, skipped } = await DemoService.loadDemoTeams();
    const workflow = await DemoService.createSampleWorkflow();
    res.json({ loaded, skipped, workflow });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT / - Updates application configuration with partial body.
 *
 * Validates input ranges and persists to DATA_ROOT/config.json.
 * Returns the full updated ConfigResponse.
 */
configRouter.put(
  "/",
  body("uploadMaxMb")
    .optional()
    .isInt({ min: 1 })
    .withMessage("uploadMaxMb must be a positive integer"),
  body("defaultTimeoutSeconds")
    .optional()
    .isInt({ min: 60, max: 86400 })
    .withMessage("defaultTimeoutSeconds must be between 60 and 86400"),
  body("autoCleanupDays")
    .optional({ values: "null" })
    .isInt({ min: 1 })
    .withMessage("autoCleanupDays must be a positive integer or null"),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { uploadMaxMb, defaultTimeoutSeconds, autoCleanupDays } = req.body;
      const partial: Record<string, unknown> = {};
      if (uploadMaxMb !== undefined) partial.uploadMaxMb = uploadMaxMb;
      if (defaultTimeoutSeconds !== undefined) partial.defaultTimeoutSeconds = defaultTimeoutSeconds;
      if (autoCleanupDays !== undefined) partial.autoCleanupDays = autoCleanupDays;

      await ConfigService.updateConfig(partial);
      const response = await ConfigService.getConfigResponse();
      res.json({ config: response });
    } catch (err) {
      next(err);
    }
  },
);
