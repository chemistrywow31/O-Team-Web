import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { body, param } from "express-validator";
import { ScheduleService } from "../services/schedule-service.js";
import { ServiceError } from "../utils/service-error.js";
import { validateRequest } from "../middleware/validate-request.js";

export const schedulesRouter = Router();

/** GET /schedules — list all schedules, newest first. */
schedulesRouter.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const schedules = await ScheduleService.list();
    res.json({ schedules });
  } catch (err) {
    next(err);
  }
});

/** POST /schedules — create a new schedule. */
schedulesRouter.post(
  "/",
  body("workflowId").isString().notEmpty().withMessage("workflowId is required"),
  body("name").isString().isLength({ min: 1, max: 200 }).withMessage("name is required (<=200 chars)"),
  body("cronExpression").isString().notEmpty().withMessage("cronExpression is required"),
  body("timezone").optional().isString(),
  body("mode").optional().isIn(["full-auto", "step-by-step"]),
  body("initialInput").optional().isString().isLength({ max: 20000 }),
  body("enabled").optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await ScheduleService.create(req.body);
      res.status(201).json({ schedule });
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/** PATCH /schedules/:id — update fields. */
schedulesRouter.patch(
  "/:id",
  param("id").isString().notEmpty(),
  body("name").optional().isString().isLength({ min: 1, max: 200 }),
  body("cronExpression").optional().isString().notEmpty(),
  body("timezone").optional().isString(),
  body("mode").optional().isIn(["full-auto", "step-by-step"]),
  body("initialInput").optional().isString().isLength({ max: 20000 }),
  body("enabled").optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schedule = await ScheduleService.update(req.params.id as string, req.body);
      res.json({ schedule });
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);

/** DELETE /schedules/:id — remove a schedule and unregister its job. */
schedulesRouter.delete(
  "/:id",
  param("id").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await ScheduleService.delete(req.params.id as string);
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

/** POST /schedules/:id/run-now — fire immediately (outside the cron cadence). */
schedulesRouter.post(
  "/:id/run-now",
  param("id").isString().notEmpty(),
  validateRequest,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await ScheduleService.runNow(req.params.id as string);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof ServiceError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      next(err);
    }
  },
);
