import mongoose from "mongoose";
import { logger } from "./logger.js";

export async function connectDb(uri: string): Promise<void> {
  try {
    await mongoose.connect(uri);
    logger.info("MongoDB connected");
  } catch (err) {
    logger.error("MongoDB connection failed", err);
    process.exit(1);
  }
}

export function getDbStatus(): "connected" | "disconnected" {
  return mongoose.connection.readyState === 1 ? "connected" : "disconnected";
}
