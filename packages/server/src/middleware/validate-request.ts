import type { Request, Response, NextFunction } from "express";
import { validationResult } from "express-validator";
import type { ErrorResponse } from "@o-team/shared";

/**
 * Shared middleware to check express-validator results and return 400 on validation failure.
 *
 * Returns a unified ErrorResponse with:
 * - error: "VALIDATION_ERROR"
 * - message: "Request validation failed"
 * - details: array of field-level validation errors
 *
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function validateRequest(req: Request, res: Response, next: NextFunction): void {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const body: ErrorResponse = {
      error: "VALIDATION_ERROR",
      message: "Request validation failed",
      details: errors.array(),
    };
    res.status(400).json(body);
    return;
  }
  next();
}
