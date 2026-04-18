import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import { errorHandler } from "../middleware/error-handler.js";
import { ServiceError } from "../utils/service-error.js";

// Mock the logger to prevent actual log output in tests and to verify redaction
vi.mock("../logger.js", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

/**
 * Creates a test app that throws a given error from a route handler,
 * then passes through the error handler.
 */
function createErrorApp(errorToThrow: Error): express.Express {
  const app = express();

  app.get("/test", (_req: Request, _res: Response, next: NextFunction) => {
    next(errorToThrow);
  });

  app.use(errorHandler);

  return app;
}

describe("errorHandler middleware", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalNodeEnv !== undefined) {
      process.env.NODE_ENV = originalNodeEnv;
    } else {
      delete process.env.NODE_ENV;
    }
    vi.clearAllMocks();
  });

  it("formats ServiceError with correct code, message, and status", async () => {
    const err = new ServiceError("TEAM_NOT_FOUND", "Team not found", 404);
    const app = createErrorApp(err);

    const res = await request(app).get("/test");

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      error: "TEAM_NOT_FOUND",
      message: "Team not found",
    });
  });

  it("formats Mongoose ValidationError as VALIDATION_ERROR with HTTP 400", async () => {
    // Simulate a Mongoose ValidationError structure
    const err = new Error("Validation failed") as Error & {
      name: string;
      errors: Record<string, { message: string }>;
    };
    err.name = "ValidationError";
    err.errors = {
      name: { message: "Path `name` is required." },
      slug: { message: "Path `slug` is required." },
    };

    const app = createErrorApp(err);
    const res = await request(app).get("/test");

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
    expect(res.body.message).toBe("Document validation failed");
    expect(res.body.details).toBeDefined();
  });

  it("formats unknown Error as INTERNAL_ERROR with HTTP 500 in production (no stack)", async () => {
    process.env.NODE_ENV = "production";
    const err = new Error("Something broke");

    const app = createErrorApp(err);
    const res = await request(app).get("/test");

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({
      error: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    });
    // Must NOT leak stack trace or original message in production
    expect(res.body.details).toBeUndefined();
    expect(res.body.stack).toBeUndefined();
  });

  it("includes stack in details when NODE_ENV=development", async () => {
    process.env.NODE_ENV = "development";
    const err = new Error("Dev error");

    const app = createErrorApp(err);
    const res = await request(app).get("/test");

    expect(res.status).toBe(500);
    expect(res.body.error).toBe("INTERNAL_ERROR");
    expect(res.body.details).toBeDefined();
    expect(res.body.details.stack).toBeDefined();
  });

  it("redacts apiKey field from error metadata logged to winston", async () => {
    const { logger } = await import("../logger.js");
    const err = new Error("Connection failed") as Error & { apiKey?: string };
    err.apiKey = "super-secret-key";

    const app = createErrorApp(err);
    await request(app).get("/test");

    // Verify logger.error was called and apiKey was not passed as-is
    expect(logger.error).toHaveBeenCalled();
    const logCall = vi.mocked(logger.error).mock.calls[0] as unknown[];
    // Second argument is the metadata object
    const logMeta = logCall.length > 1 ? (logCall[1] as Record<string, unknown>) : undefined;
    // apiKey should not appear in the logged metadata
    if (logMeta && typeof logMeta === "object") {
      expect(logMeta).not.toHaveProperty("apiKey", "super-secret-key");
    }
  });
});
