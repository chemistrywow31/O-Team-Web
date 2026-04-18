import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import express from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";

/**
 * Creates a minimal Express app that mounts authMiddleware on /api/v1.
 */
function createTestApp(): express.Express {
  const app = express();
  app.use(express.json());

  // Mount auth middleware at /api/v1
  app.use("/api/v1", authMiddleware);

  // Health endpoint (should be exempt)
  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Protected endpoint
  app.get("/api/v1/teams", (_req, res) => {
    res.json({ teams: [] });
  });

  app.post("/api/v1/runs", (_req, res) => {
    res.json({ run: {} });
  });

  return app;
}

describe("authMiddleware", () => {
  const originalApiKey = process.env.API_KEY;

  afterEach(() => {
    // Restore original value
    if (originalApiKey !== undefined) {
      process.env.API_KEY = originalApiKey;
    } else {
      delete process.env.API_KEY;
    }
  });

  describe("when API_KEY env is NOT set", () => {
    beforeEach(() => {
      delete process.env.API_KEY;
    });

    it("passes all requests through (no auth required)", async () => {
      const app = createTestApp();
      const res = await request(app).get("/api/v1/teams");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ teams: [] });
    });

    it("passes health endpoint", async () => {
      const app = createTestApp();
      const res = await request(app).get("/api/v1/health");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok" });
    });
  });

  describe("when API_KEY env IS set", () => {
    beforeEach(() => {
      process.env.API_KEY = "test-secret-key";
    });

    it("passes request when X-API-Key header matches", async () => {
      const app = createTestApp();
      const res = await request(app)
        .get("/api/v1/teams")
        .set("X-API-Key", "test-secret-key");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ teams: [] });
    });

    it("returns 401 when X-API-Key header is missing", async () => {
      const app = createTestApp();
      const res = await request(app).get("/api/v1/teams");

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: "UNAUTHORIZED",
        message: "Invalid or missing API key",
      });
    });

    it("returns 401 when X-API-Key header value is wrong", async () => {
      const app = createTestApp();
      const res = await request(app)
        .get("/api/v1/teams")
        .set("X-API-Key", "wrong-key");

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: "UNAUTHORIZED",
        message: "Invalid or missing API key",
      });
    });

    it("passes GET /api/v1/health even without API key (health exempt)", async () => {
      const app = createTestApp();
      const res = await request(app).get("/api/v1/health");

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok" });
    });
  });
});
