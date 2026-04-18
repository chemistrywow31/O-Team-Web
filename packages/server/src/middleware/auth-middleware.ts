import type { Request, Response, NextFunction } from "express";
import type { ErrorResponse } from "@o-team/shared";

/**
 * Optional API key authentication middleware.
 *
 * Behavior:
 * - If API_KEY env var is not set or empty, all requests pass through (no auth).
 * - If API_KEY is set, the /api/v1/health endpoint is exempt (always passes).
 * - All other requests must include a matching X-API-Key header.
 * - Returns 401 with UNAUTHORIZED error if the key is missing or incorrect.
 *
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const apiKey = process.env.API_KEY;

  // If API_KEY is not configured, skip auth entirely
  if (!apiKey) {
    next();
    return;
  }

  // Health endpoint is always exempt from auth
  if (req.originalUrl === "/api/v1/health") {
    next();
    return;
  }

  // Check X-API-Key header
  const providedKey = req.headers["x-api-key"];
  if (providedKey === apiKey) {
    next();
    return;
  }

  // Unauthorized
  const body: ErrorResponse = {
    error: "UNAUTHORIZED",
    message: "Invalid or missing API key",
  };
  res.status(401).json(body);
}
