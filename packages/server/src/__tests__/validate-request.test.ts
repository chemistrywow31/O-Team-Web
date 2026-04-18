import { describe, it, expect } from "vitest";
import request from "supertest";
import express from "express";
import { body } from "express-validator";
import { validateRequest } from "../middleware/validate-request.js";

/**
 * Creates a minimal Express app with a single route that uses validateRequest middleware.
 */
function createTestApp(): express.Express {
  const app = express();
  app.use(express.json());

  app.post(
    "/test",
    body("name").isString().notEmpty().withMessage("name is required"),
    body("email").isEmail().withMessage("email must be valid"),
    validateRequest,
    (_req, res) => {
      res.json({ success: true });
    },
  );

  return app;
}

describe("validateRequest middleware", () => {
  it("returns 400 with VALIDATION_ERROR when express-validator finds errors", async () => {
    const app = createTestApp();
    const res = await request(app).post("/test").send({});

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: "VALIDATION_ERROR",
      message: "Request validation failed",
    });
    expect(res.body.details).toBeDefined();
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it("calls next() and proceeds to handler when no validation errors", async () => {
    const app = createTestApp();
    const res = await request(app)
      .post("/test")
      .send({ name: "Test", email: "test@example.com" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
  });

  it("includes field-level error details in the details array", async () => {
    const app = createTestApp();
    const res = await request(app).post("/test").send({ name: "", email: "not-email" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("VALIDATION_ERROR");
    expect(res.body.details.length).toBeGreaterThanOrEqual(1);
  });
});
