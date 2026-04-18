/**
 * Application configuration stored in config.json at DATA_ROOT.
 * Represents runtime-mutable settings.
 */
export interface AppConfig {
  apiKey?: string;
  uploadMaxMb: number;
  defaultTimeoutSeconds: number;
  autoCleanupDays: number | null;
  bindHost: string;
}

/**
 * Configuration response shape for GET /api/v1/config endpoint.
 * Exposes safe configuration values without secrets.
 */
export interface ConfigResponse {
  dataRoot: string;
  uploadMaxMb: number;
  defaultTimeoutSeconds: number;
  apiKeyConfigured: boolean;
  autoCleanupDays: number | null;
}
