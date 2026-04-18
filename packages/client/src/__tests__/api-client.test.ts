import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiGet, apiPost, apiPostMultipart, apiDelete, ApiError } from "../lib/api-client";

const mockFetch = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockReset();
});

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function emptyResponse(status = 204): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(undefined),
  } as Response;
}

describe("ApiError", () => {
  it("has code, message, and status properties", () => {
    const err = new ApiError("TEAM_NOT_FOUND", "Team not found", 404);
    expect(err.code).toBe("TEAM_NOT_FOUND");
    expect(err.message).toBe("Team not found");
    expect(err.status).toBe(404);
    expect(err.name).toBe("ApiError");
    expect(err).toBeInstanceOf(Error);
  });

  it("has optional details property", () => {
    const err = new ApiError("VALIDATION_ERROR", "Invalid input", 400, { field: "name" });
    expect(err.details).toEqual({ field: "name" });
  });
});

describe("apiGet", () => {
  it("fetches URL with base URL prefix and returns parsed JSON", async () => {
    const data = { teams: [{ _id: "1", name: "Test" }] };
    mockFetch.mockResolvedValue(jsonResponse(data));

    const result = await apiGet("/teams");

    expect(mockFetch).toHaveBeenCalledWith("/api/v1/teams");
    expect(result).toEqual(data);
  });

  it("throws ApiError with code and message on HTTP 400 response", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse({ error: "INVALID_INPUT", message: "Name is required" }, 400)
    );

    await expect(apiGet("/teams")).rejects.toThrow(ApiError);
    try {
      await apiGet("/teams");
    } catch (err) {
      const apiErr = err as ApiError;
      expect(apiErr.code).toBe("INVALID_INPUT");
      expect(apiErr.message).toBe("Name is required");
      expect(apiErr.status).toBe(400);
    }
  });

  it("throws ApiError on HTTP 500 response", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse({ error: "INTERNAL_ERROR", message: "Server error" }, 500)
    );

    await expect(apiGet("/teams")).rejects.toThrow(ApiError);
    try {
      await apiGet("/teams");
    } catch (err) {
      const apiErr = err as ApiError;
      expect(apiErr.code).toBe("INTERNAL_ERROR");
      expect(apiErr.status).toBe(500);
    }
  });

  it("throws ApiError with defaults when body has no error/message fields", async () => {
    mockFetch.mockResolvedValue(jsonResponse({}, 502));

    await expect(apiGet("/teams")).rejects.toThrow(ApiError);
    try {
      await apiGet("/teams");
    } catch (err) {
      const apiErr = err as ApiError;
      expect(apiErr.code).toBe("UNKNOWN_ERROR");
      expect(apiErr.message).toBe("Request failed");
    }
  });
});

describe("apiPost", () => {
  it("sends JSON body with Content-Type application/json", async () => {
    const requestBody = { source: "git", gitUrl: "https://example.com/repo.git" };
    const responseData = { team: { _id: "1", name: "Test" } };
    mockFetch.mockResolvedValue(jsonResponse(responseData));

    const result = await apiPost("/teams", requestBody);

    expect(mockFetch).toHaveBeenCalledWith("/api/v1/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });
    expect(result).toEqual(responseData);
  });
});

describe("apiPostMultipart", () => {
  it("sends FormData without setting Content-Type (browser auto-sets boundary)", async () => {
    const formData = new FormData();
    formData.append("file", new Blob(["test"]), "test.zip");
    formData.append("source", "zip");
    const responseData = { team: { _id: "1", name: "Test" } };
    mockFetch.mockResolvedValue(jsonResponse(responseData));

    const result = await apiPostMultipart("/teams", formData);

    expect(mockFetch).toHaveBeenCalledWith("/api/v1/teams", {
      method: "POST",
      body: formData,
    });
    expect(result).toEqual(responseData);
  });
});

describe("apiDelete", () => {
  it("sends DELETE request and returns void on 204", async () => {
    mockFetch.mockResolvedValue(emptyResponse(204));

    const result = await apiDelete("/teams/abc123");

    expect(mockFetch).toHaveBeenCalledWith("/api/v1/teams/abc123", { method: "DELETE" });
    expect(result).toBeUndefined();
  });
});
