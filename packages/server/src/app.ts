import express from "express";
import cors from "cors";
import { apiRouter } from "./api/index.js";
import { errorHandler } from "./middleware/error-handler.js";
import type { ErrorResponse } from "@o-team/shared";

export function createApp(): express.Express {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: "100mb" }));

  // API routes
  app.use("/api/v1", apiRouter);

  // 404 handler
  app.use((_req, res) => {
    const body: ErrorResponse = {
      error: "NOT_FOUND",
      message: "Route not found",
    };
    res.status(404).json(body);
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}
