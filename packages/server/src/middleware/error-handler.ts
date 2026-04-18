import type { Request, Response, NextFunction } from "express";
import type { ErrorResponse } from "@o-team/shared";
import { ServiceError } from "../utils/service-error.js";
import { logger } from "../logger.js";

/**
 * Sanitize an object for logging by redacting sensitive fields.
 * Replaces values of keys matching sensitive patterns with "[REDACTED]".
 */
function sanitizeForLog(obj: Record<string, unknown>): Record<string, unknown> {
  const sensitiveKeys = ["apiKey", "api_key", "apikey", "password", "secret", "token"];
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (sensitiveKeys.includes(key.toLowerCase())) {
      result[key] = "[REDACTED]";
    } else {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Global Express error handler.
 *
 * Handles three error categories:
 * 1. ServiceError - Uses code, message, and status directly
 * 2. Mongoose ValidationError - Formats as VALIDATION_ERROR with field details
 * 3. Unknown errors - Returns INTERNAL_ERROR; suppresses stack in production
 *
 * @param err - The error object
 * @param _req - Express request (unused)
 * @param res - Express response
 * @param _next - Express next function (unused, required for Express error handler signature)
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const isProduction = process.env.NODE_ENV === "production";

  // 1. ServiceError: use code, message, status directly
  if (err instanceof ServiceError) {
    const logMeta = sanitizeForLog({ status: err.status, stack: err.stack });
    logger.error(`${err.code}: ${err.message}`, logMeta);

    const body: ErrorResponse = {
      error: err.code,
      message: err.message,
    };
    res.status(err.status).json(body);
    return;
  }

  // 2. Mongoose ValidationError: name === "ValidationError" with errors property
  if (err.name === "ValidationError" && "errors" in err) {
    const mongooseErr = err as Error & { errors: Record<string, { message: string }> };
    const details = Object.entries(mongooseErr.errors).map(([field, fieldErr]) => ({
      field,
      message: fieldErr.message,
    }));

    const logMeta = sanitizeForLog({ status: 400, fields: Object.keys(mongooseErr.errors) });
    logger.error(`VALIDATION_ERROR: ${err.message}`, logMeta);

    const body: ErrorResponse = {
      error: "VALIDATION_ERROR",
      message: "Document validation failed",
      details,
    };
    res.status(400).json(body);
    return;
  }

  // 3. Unknown errors: INTERNAL_ERROR
  const errObj = err as unknown as Record<string, unknown>;
  const logMeta = sanitizeForLog({ status: 500, stack: err.stack, ...errObj });
  logger.error(`INTERNAL_ERROR: ${err.message}`, logMeta);

  const body: ErrorResponse = {
    error: "INTERNAL_ERROR",
    message: isProduction ? "An unexpected error occurred" : err.message,
  };

  if (!isProduction) {
    body.details = { stack: err.stack, message: err.message };
  }

  res.status(500).json(body);
}
