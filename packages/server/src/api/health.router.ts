import { Router } from "express";
import { getDbStatus } from "../db.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.json({
    status: "ok",
    mongodb: getDbStatus(),
  });
});
