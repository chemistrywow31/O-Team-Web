import { createServer } from "http";
import fs from "fs";
import path from "path";
import { config } from "./config.js";
import { connectDb } from "./db.js";
import { createApp } from "./app.js";
import { setupSocketIO } from "./socket/index.js";
import { recoverRuns } from "./runner/recover-runs.js";
import { DemoService } from "./services/demo-service.js";
import { ScheduleService } from "./services/schedule-service.js";
import { logger } from "./logger.js";

function ensureDataDirs(): void {
  const dirs = ["teams", "runs", "templates"];
  for (const dir of dirs) {
    const fullPath = path.resolve(config.dataRoot, dir);
    fs.mkdirSync(fullPath, { recursive: true });
  }
  logger.info(`Data directories ensured at ${path.resolve(config.dataRoot)}`);
}

async function main(): Promise<void> {
  try {
    await connectDb(config.mongodbUri);

    const app = createApp();
    const httpServer = createServer(app);

    setupSocketIO(httpServer);
    ensureDataDirs();
    await recoverRuns();

    try {
      await DemoService.autoSetup();
    } catch (err) {
      logger.warn("Demo auto-setup failed (non-fatal)", err);
    }

    try {
      await ScheduleService.start();
    } catch (err) {
      logger.warn("Scheduler start failed (non-fatal)", err);
    }

    const shutdown = (signal: string): void => {
      logger.info(`Received ${signal}, stopping scheduler and exiting`);
      ScheduleService.stop();
      httpServer.close(() => process.exit(0));
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

    httpServer.listen(config.port, config.bindHost, () => {
      logger.info(`Server listening on http://${config.bindHost}:${config.port}`);
      if (config.bindHost === "0.0.0.0") {
        logger.warn(
          "Server is binding to 0.0.0.0 — this exposes the server to all network interfaces. Consider setting API_KEY for protection.",
        );
      }
    });
  } catch (err) {
    logger.error("Server startup failed", err);
    process.exit(1);
  }
}

main();
