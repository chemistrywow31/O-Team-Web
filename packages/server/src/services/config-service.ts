import fs from "fs/promises";
import path from "path";
import type { AppConfig, ConfigResponse } from "@o-team/shared";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { TeamModel } from "../models/team.model.js";
import { WorkflowModel } from "../models/workflow.model.js";

/** Default configuration values used when config.json is missing or malformed. */
const DEFAULT_CONFIG: AppConfig = {
  uploadMaxMb: 100,
  defaultTimeoutSeconds: 300,
  autoCleanupDays: null,
  bindHost: "127.0.0.1",
};

/**
 * Service for managing application configuration persisted to DATA_ROOT/config.json.
 *
 * Handles loading, saving, and resolving configuration including API key priority
 * (env var > config.json > throw).
 */
export class ConfigService {
  /**
   * Returns the absolute path to config.json in DATA_ROOT.
   */
  static getConfigPath(): string {
    return path.resolve(config.dataRoot, "config.json");
  }

  /**
   * Loads configuration from config.json, falling back to defaults.
   *
   * @returns Merged configuration with defaults for any missing fields
   */
  static async loadConfig(): Promise<AppConfig> {
    try {
      const raw = await fs.readFile(ConfigService.getConfigPath(), "utf-8");
      const parsed = JSON.parse(raw) as Partial<AppConfig>;
      return { ...DEFAULT_CONFIG, ...parsed };
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "ENOENT") {
        return { ...DEFAULT_CONFIG };
      }
      logger.warn("config.json is malformed, using defaults");
      return { ...DEFAULT_CONFIG };
    }
  }

  /**
   * Persists configuration to DATA_ROOT/config.json as formatted JSON.
   * Creates the DATA_ROOT directory if it does not exist.
   *
   * @param appConfig - Configuration to persist
   */
  static async saveConfig(appConfig: AppConfig): Promise<void> {
    const configPath = ConfigService.getConfigPath();
    await fs.mkdir(path.dirname(configPath), { recursive: true });
    await fs.writeFile(configPath, JSON.stringify(appConfig, null, 2), "utf-8");
  }

  /**
   * Builds a safe ConfigResponse for the API (never exposes apiKey).
   *
   * @returns ConfigResponse with apiKeyConfigured boolean
   */
  static async getConfigResponse(): Promise<ConfigResponse> {
    const loaded = await ConfigService.loadConfig();
    return {
      dataRoot: path.resolve(config.dataRoot),
      uploadMaxMb: loaded.uploadMaxMb,
      defaultTimeoutSeconds: loaded.defaultTimeoutSeconds,
      apiKeyConfigured: Boolean(process.env.ANTHROPIC_API_KEY || loaded.apiKey),
      autoCleanupDays: loaded.autoCleanupDays,
    };
  }

  /**
   * Resolves the API key with priority: env var > config.json > throw.
   *
   * @returns The resolved API key
   * @throws Error when no API key is configured in either source
   */
  static async resolvedApiKey(): Promise<string> {
    const envKey = process.env.ANTHROPIC_API_KEY;
    if (envKey) {
      return envKey;
    }
    const loaded = await ConfigService.loadConfig();
    if (loaded.apiKey) {
      return loaded.apiKey;
    }
    throw new Error("API key not configured");
  }

  /**
   * Merges a partial update into the existing configuration and persists.
   *
   * @param partial - Fields to update (only specified fields are changed)
   * @returns The full updated configuration
   */
  static async updateConfig(partial: Partial<Omit<AppConfig, "apiKey">>): Promise<AppConfig> {
    const loaded = await ConfigService.loadConfig();
    const merged: AppConfig = { ...loaded, ...partial };
    await ConfigService.saveConfig(merged);
    return merged;
  }

  /**
   * Returns onboarding status based on team and workflow counts.
   *
   * needsOnboarding is true when both teams and workflows are empty,
   * indicating a fresh install that should show the guided onboarding flow.
   *
   * @returns Onboarding status with counts
   */
  static async getOnboardingStatus(): Promise<{
    needsOnboarding: boolean;
    teamCount: number;
    workflowCount: number;
  }> {
    const teamCount = await TeamModel.countDocuments();
    const workflowCount = await WorkflowModel.countDocuments();
    return {
      needsOnboarding: teamCount === 0 && workflowCount === 0,
      teamCount,
      workflowCount,
    };
  }
}
