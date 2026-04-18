import { describe, it, expect, vi, beforeEach } from "vitest";
import { slugify, generateUniqueSlug } from "../utils/slug.js";

vi.mock("../models/team.model.js", () => ({
  TeamModel: {
    findOne: vi.fn(),
  },
}));

import { TeamModel } from "../models/team.model.js";

const mockFindOne = TeamModel.findOne as ReturnType<typeof vi.fn>;

describe("slugify", () => {
  it("converts simple name to kebab-case", () => {
    expect(slugify("My Agent Team")).toBe("my-agent-team");
  });

  it("removes special characters and preserves hyphens", () => {
    expect(slugify("D-Team (Dev Team) v2.0")).toBe("d-team-dev-team-v20");
  });

  it("trims and collapses whitespace to single hyphens", () => {
    expect(slugify("  Spaces  And   More  ")).toBe("spaces-and-more");
  });

  it("converts uppercase to lowercase", () => {
    expect(slugify("UPPERCASE")).toBe("uppercase");
  });

  it("removes non-ASCII chars and falls back to untitled if empty", () => {
    expect(slugify("\u4F60\u597D\u4E16\u754C")).toBe("untitled");
  });

  it("truncates to 100 characters", () => {
    const longName = "a".repeat(150);
    const result = slugify(longName);
    expect(result.length).toBeLessThanOrEqual(100);
    expect(result).toBe("a".repeat(100));
  });

  it("handles empty string by returning untitled", () => {
    expect(slugify("")).toBe("untitled");
  });

  it("handles string with only special characters by returning untitled", () => {
    expect(slugify("@#$%^&*()")).toBe("untitled");
  });
});

describe("generateUniqueSlug", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns base slug when no conflict exists", async () => {
    mockFindOne.mockResolvedValue(null);

    const result = await generateUniqueSlug("my-team");
    expect(result).toBe("my-team");
    expect(mockFindOne).toHaveBeenCalledWith({ slug: "my-team" });
  });

  it("appends -2 when base slug exists", async () => {
    mockFindOne
      .mockResolvedValueOnce({ slug: "my-team" }) // my-team exists
      .mockResolvedValueOnce(null); // my-team-2 is free

    const result = await generateUniqueSlug("my-team");
    expect(result).toBe("my-team-2");
  });

  it("appends -3 when both base and -2 exist", async () => {
    mockFindOne
      .mockResolvedValueOnce({ slug: "my-team" }) // my-team exists
      .mockResolvedValueOnce({ slug: "my-team-2" }) // my-team-2 exists
      .mockResolvedValueOnce(null); // my-team-3 is free

    const result = await generateUniqueSlug("my-team");
    expect(result).toBe("my-team-3");
  });

  it("throws error when all 99 slug variants are taken", async () => {
    mockFindOne.mockResolvedValue({ slug: "taken" }); // always returns a result

    await expect(generateUniqueSlug("my-team")).rejects.toThrow(
      "Could not generate unique slug",
    );
  });

  it("slugifies the base name before checking uniqueness", async () => {
    mockFindOne.mockResolvedValue(null);

    const result = await generateUniqueSlug("My Agent Team");
    expect(result).toBe("my-agent-team");
    expect(mockFindOne).toHaveBeenCalledWith({ slug: "my-agent-team" });
  });
});
