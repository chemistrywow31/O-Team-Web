import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";

// Mock config module to control dataRoot
vi.mock("../config.js", () => ({
  config: {
    dataRoot: "/tmp/test-config",
  },
}));

// Mock logger
vi.mock("../logger.js", () => ({
  logger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { ConfigService } from "../services/config-service.js";
import { logger } from "../logger.js";

let tmpDir: string;

beforeEach(async () => {
  tmpDir = path.join(os.tmpdir(), `config-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  await fs.mkdir(tmpDir, { recursive: true });
  // Override the config dataRoot for each test
  const { config } = await import("../config.js");
  config.dataRoot = tmpDir;
  vi.clearAllMocks();
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe("ConfigService.loadConfig", () => {
  it("returns defaults when config.json does not exist", async () => {
    const result = await ConfigService.loadConfig();

    expect(result.uploadMaxMb).toBe(100);
    expect(result.defaultTimeoutSeconds).toBe(300);
    expect(result.autoCleanupDays).toBeNull();
    expect(result.bindHost).toBe("127.0.0.1");
  });

  it("reads and parses existing config.json correctly", async () => {
    const configData = {
      uploadMaxMb: 200,
      defaultTimeoutSeconds: 600,
      autoCleanupDays: 30,
      bindHost: "0.0.0.0",
    };
    await fs.writeFile(path.join(tmpDir, "config.json"), JSON.stringify(configData));

    const result = await ConfigService.loadConfig();

    expect(result.uploadMaxMb).toBe(200);
    expect(result.defaultTimeoutSeconds).toBe(600);
    expect(result.autoCleanupDays).toBe(30);
    expect(result.bindHost).toBe("0.0.0.0");
  });

  it("returns defaults and logs WARN when config.json is malformed JSON", async () => {
    await fs.writeFile(path.join(tmpDir, "config.json"), "not-valid-json{{{");

    const result = await ConfigService.loadConfig();

    expect(result.uploadMaxMb).toBe(100);
    expect(result.defaultTimeoutSeconds).toBe(300);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("config.json is malformed"),
    );
  });
});

describe("ConfigService.saveConfig", () => {
  it("writes config to DATA_ROOT/config.json as formatted JSON", async () => {
    const configData = {
      uploadMaxMb: 150,
      defaultTimeoutSeconds: 900,
      autoCleanupDays: 7,
      bindHost: "127.0.0.1",
    };

    await ConfigService.saveConfig(configData);

    const raw = await fs.readFile(path.join(tmpDir, "config.json"), "utf-8");
    const parsed = JSON.parse(raw);
    expect(parsed.uploadMaxMb).toBe(150);
    expect(parsed.defaultTimeoutSeconds).toBe(900);
    // Verify it is formatted (has newlines)
    expect(raw).toContain("\n");
  });

  it("creates DATA_ROOT directory if it does not exist", async () => {
    const nestedDir = path.join(tmpDir, "nested", "dir");
    const { config } = await import("../config.js");
    config.dataRoot = nestedDir;

    await ConfigService.saveConfig({
      uploadMaxMb: 100,
      defaultTimeoutSeconds: 300,
      autoCleanupDays: null,
      bindHost: "127.0.0.1",
    });

    const raw = await fs.readFile(path.join(nestedDir, "config.json"), "utf-8");
    expect(JSON.parse(raw).uploadMaxMb).toBe(100);

    // Restore dataRoot
    config.dataRoot = tmpDir;
  });
});

describe("ConfigService.getConfigResponse", () => {
  it("returns ConfigResponse with apiKeyConfigured=true when env ANTHROPIC_API_KEY is set", async () => {
    const original = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "sk-test-12345";

    try {
      const result = await ConfigService.getConfigResponse();

      expect(result.apiKeyConfigured).toBe(true);
      expect(result).toHaveProperty("dataRoot");
      expect(result).toHaveProperty("uploadMaxMb");
      expect(result).toHaveProperty("defaultTimeoutSeconds");
      expect(result).toHaveProperty("autoCleanupDays");
    } finally {
      if (original === undefined) {
        delete process.env.ANTHROPIC_API_KEY;
      } else {
        process.env.ANTHROPIC_API_KEY = original;
      }
    }
  });

  it("returns ConfigResponse with apiKeyConfigured=false when no key configured", async () => {
    const original = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    try {
      const result = await ConfigService.getConfigResponse();
      expect(result.apiKeyConfigured).toBe(false);
    } finally {
      if (original !== undefined) {
        process.env.ANTHROPIC_API_KEY = original;
      }
    }
  });

  it("never includes apiKey field in response", async () => {
    // Write config with apiKey
    const configData = {
      apiKey: "sk-secret-key",
      uploadMaxMb: 100,
      defaultTimeoutSeconds: 300,
      autoCleanupDays: null,
      bindHost: "127.0.0.1",
    };
    await fs.writeFile(path.join(tmpDir, "config.json"), JSON.stringify(configData));

    const original = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    try {
      const result = await ConfigService.getConfigResponse();
      expect((result as unknown as Record<string, unknown>)["apiKey"]).toBeUndefined();
      // But apiKeyConfigured should be true because config.json has apiKey
      expect(result.apiKeyConfigured).toBe(true);
    } finally {
      if (original !== undefined) {
        process.env.ANTHROPIC_API_KEY = original;
      }
    }
  });
});

describe("ConfigService.resolvedApiKey", () => {
  it("returns env var when ANTHROPIC_API_KEY is set", async () => {
    const original = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "sk-env-key";

    try {
      const key = await ConfigService.resolvedApiKey();
      expect(key).toBe("sk-env-key");
    } finally {
      if (original === undefined) {
        delete process.env.ANTHROPIC_API_KEY;
      } else {
        process.env.ANTHROPIC_API_KEY = original;
      }
    }
  });

  it("returns config.json apiKey when env var not set", async () => {
    const configData = {
      apiKey: "sk-config-key",
      uploadMaxMb: 100,
      defaultTimeoutSeconds: 300,
      autoCleanupDays: null,
      bindHost: "127.0.0.1",
    };
    await fs.writeFile(path.join(tmpDir, "config.json"), JSON.stringify(configData));

    const original = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    try {
      const key = await ConfigService.resolvedApiKey();
      expect(key).toBe("sk-config-key");
    } finally {
      if (original !== undefined) {
        process.env.ANTHROPIC_API_KEY = original;
      }
    }
  });

  it("throws 'API key not configured' when neither source has key", async () => {
    const original = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;

    try {
      await expect(ConfigService.resolvedApiKey()).rejects.toThrow("API key not configured");
    } finally {
      if (original !== undefined) {
        process.env.ANTHROPIC_API_KEY = original;
      }
    }
  });
});

describe("ConfigService.updateConfig", () => {
  it("merges partial update with existing config and saves", async () => {
    // Write initial config
    const initialConfig = {
      uploadMaxMb: 100,
      defaultTimeoutSeconds: 300,
      autoCleanupDays: null,
      bindHost: "127.0.0.1",
    };
    await fs.writeFile(path.join(tmpDir, "config.json"), JSON.stringify(initialConfig));

    const result = await ConfigService.updateConfig({ uploadMaxMb: 200 });

    expect(result.uploadMaxMb).toBe(200);
    expect(result.defaultTimeoutSeconds).toBe(300); // unchanged

    // Verify persisted
    const raw = await fs.readFile(path.join(tmpDir, "config.json"), "utf-8");
    expect(JSON.parse(raw).uploadMaxMb).toBe(200);
  });
});
