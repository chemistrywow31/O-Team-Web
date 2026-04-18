import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";

describe("Health endpoint", () => {
  it("GET /api/v1/health returns 200 with { status: 'ok' }", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("status", "ok");
  });

  it("GET /api/v1/health response includes mongodb field", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("mongodb");
    expect(["connected", "disconnected"]).toContain(res.body.mongodb);
  });

  it("Unknown route returns 404 with ErrorResponse format", async () => {
    const app = createApp();
    const res = await request(app).get("/nonexistent");

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty("error");
    expect(res.body).toHaveProperty("message");
    expect(res.body.error).toBe("NOT_FOUND");
  });

  it("Error handler returns ErrorResponse format without stack in production", async () => {
    const app = createApp();
    const res = await request(app).get("/nonexistent");

    expect(res.body).not.toHaveProperty("stack");
    expect(res.body).toMatchObject({
      error: expect.any(String),
      message: expect.any(String),
    });
  });

  it("createApp() returns an Express application instance", () => {
    const app = createApp();

    expect(app).toBeDefined();
    expect(typeof app.listen).toBe("function");
    expect(typeof app.use).toBe("function");
  });
});
