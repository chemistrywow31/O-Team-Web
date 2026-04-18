import winston from "winston";
import { config } from "./config.js";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Custom winston format that redacts sensitive fields (apiKey) from log output.
 * Recursively scans logged objects and replaces apiKey values with [REDACTED].
 */
const redactSensitive = winston.format((info) => {
  const redact = (obj: Record<string, unknown>): void => {
    for (const key of Object.keys(obj)) {
      if (key === "apiKey") {
        obj[key] = "[REDACTED]";
      } else if (obj[key] && typeof obj[key] === "object" && !Array.isArray(obj[key])) {
        redact(obj[key] as Record<string, unknown>);
      }
    }
  };
  redact(info as unknown as Record<string, unknown>);
  return info;
});

export const logger = winston.createLogger({
  level: config.logLevel,
  format: isProduction
    ? winston.format.combine(redactSensitive(), winston.format.timestamp(), winston.format.json())
    : winston.format.combine(
        redactSensitive(),
        winston.format.colorize(),
        winston.format.timestamp({ format: "HH:mm:ss" }),
        winston.format.printf(({ timestamp, level, message, ...rest }) => {
          const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
          return `${timestamp} ${level}: ${message}${extra}`;
        }),
      ),
  transports: [new winston.transports.Console()],
});
