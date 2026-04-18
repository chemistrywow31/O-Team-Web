import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  bindHost: process.env.BIND_HOST || "127.0.0.1",
  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/oteam",
  dataRoot: process.env.DATA_ROOT || "./data",
  logLevel: process.env.LOG_LEVEL || "info",
  uploadMaxMb: parseInt(process.env.UPLOAD_MAX_MB || "100", 10),
  nodeDefaultTimeoutSec: parseInt(process.env.NODE_DEFAULT_TIMEOUT_SEC || "1800", 10),
};
