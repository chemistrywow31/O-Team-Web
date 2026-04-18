import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/api-client", () => ({
  apiGet: vi.fn(),
}));

import { apiGet } from "../lib/api-client";
import { fetchDirectories } from "../lib/fs-api";
import type { FsBrowseResponse } from "@o-team/shared";

const mockApiGet = vi.mocked(apiGet);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchDirectories", () => {
  const mockResponse: FsBrowseResponse = {
    currentPath: "/Users/wow",
    entries: [
      { name: "wrk", path: "/Users/wow/wrk", hasChildren: true },
      { name: "docs", path: "/Users/wow/docs", hasChildren: false },
    ],
  };

  it("calls apiGet without path parameter when dirPath is omitted", async () => {
    mockApiGet.mockResolvedValue(mockResponse);

    const result = await fetchDirectories();

    expect(mockApiGet).toHaveBeenCalledWith("/fs/browse");
    expect(result).toEqual(mockResponse);
  });

  it("calls apiGet with encoded path parameter when dirPath is provided", async () => {
    mockApiGet.mockResolvedValue(mockResponse);

    const result = await fetchDirectories("/Users/wow");

    expect(mockApiGet).toHaveBeenCalledWith("/fs/browse?path=%2FUsers%2Fwow");
    expect(result).toEqual(mockResponse);
  });

  it("returns the FsBrowseResponse from apiGet", async () => {
    mockApiGet.mockResolvedValue(mockResponse);

    const result = await fetchDirectories();

    expect(result.currentPath).toBe("/Users/wow");
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0].name).toBe("wrk");
  });
});
