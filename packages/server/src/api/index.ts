import { Router } from "express";
import { authMiddleware } from "../middleware/auth-middleware.js";
import { healthRouter } from "./health.router.js";
import { configRouter } from "./config.router.js";
import { teamsRouter } from "./teams.router.js";
import { chainsRouter } from "./chains.router.js";
import { workflowsRouter } from "./workflows.router.js";
import { runsRouter } from "./runs.router.js";
import { workspaceRouter } from "./workspace.router.js";
import { chatRouter } from "./chat.router.js";
import { fsRouter } from "./fs.router.js";
import { filesRouter } from "./files.router.js";
import { schedulesRouter } from "./schedules.router.js";

export const apiRouter = Router();

// Auth middleware runs before all routes; health is exempt via originalUrl check
apiRouter.use(authMiddleware);

apiRouter.use("/health", healthRouter);
apiRouter.use("/config", configRouter);
apiRouter.use("/teams", teamsRouter);
apiRouter.use("/chains", chainsRouter);
apiRouter.use("/workflows", workflowsRouter);
apiRouter.use("/runs", runsRouter);
apiRouter.use("/runs", workspaceRouter);
apiRouter.use("/runs", chatRouter);
apiRouter.use("/fs", fsRouter);
apiRouter.use("/files", filesRouter);
apiRouter.use("/schedules", schedulesRouter);
