import { describe, it, expect, beforeEach } from "vitest";
import {
  RECENT_FOLDERS_KEY,
  RECENT_FOLDERS_LIMIT,
  addRecentFolder,
  clearRecentFolders,
  getRecentFolders,
  removeRecentFolder,
} from "../lib/recent-folders";

beforeEach(() => {
  localStorage.clear();
});

describe("recent-folders", () => {
  it("returns empty array when nothing is stored", () => {
    expect(getRecentFolders()).toEqual([]);
  });

  it("adds an absolute path as the most recent entry", () => {
    addRecentFolder("/Users/wow/wrk/alpha");
    expect(getRecentFolders()).toEqual(["/Users/wow/wrk/alpha"]);
  });

  it("places the most recently added folder first", () => {
    addRecentFolder("/a");
    addRecentFolder("/b");
    addRecentFolder("/c");
    expect(getRecentFolders()).toEqual(["/c", "/b", "/a"]);
  });

  it("deduplicates by moving an existing path to the front", () => {
    addRecentFolder("/a");
    addRecentFolder("/b");
    addRecentFolder("/a");
    expect(getRecentFolders()).toEqual(["/a", "/b"]);
  });

  it("caps the list at RECENT_FOLDERS_LIMIT entries", () => {
    for (let i = 0; i < RECENT_FOLDERS_LIMIT + 3; i++) {
      addRecentFolder(`/path/${i}`);
    }
    const list = getRecentFolders();
    expect(list.length).toBe(RECENT_FOLDERS_LIMIT);
    expect(list[0]).toBe(`/path/${RECENT_FOLDERS_LIMIT + 2}`);
    expect(list[list.length - 1]).toBe(`/path/3`);
  });

  it("ignores empty or whitespace-only paths", () => {
    addRecentFolder("");
    addRecentFolder("   ");
    expect(getRecentFolders()).toEqual([]);
  });

  it("trims surrounding whitespace before storing", () => {
    addRecentFolder("   /Users/wow/wrk/alpha   ");
    expect(getRecentFolders()).toEqual(["/Users/wow/wrk/alpha"]);
  });

  it("removes a specific path without touching others", () => {
    addRecentFolder("/a");
    addRecentFolder("/b");
    addRecentFolder("/c");
    removeRecentFolder("/b");
    expect(getRecentFolders()).toEqual(["/c", "/a"]);
  });

  it("clears all recent folders", () => {
    addRecentFolder("/a");
    addRecentFolder("/b");
    clearRecentFolders();
    expect(getRecentFolders()).toEqual([]);
    expect(localStorage.getItem(RECENT_FOLDERS_KEY)).toBeNull();
  });

  it("recovers from corrupt JSON by returning an empty list", () => {
    localStorage.setItem(RECENT_FOLDERS_KEY, "{not-json");
    expect(getRecentFolders()).toEqual([]);
  });

  it("filters out non-string items from stored payload", () => {
    localStorage.setItem(
      RECENT_FOLDERS_KEY,
      JSON.stringify(["/a", 42, null, "/b", { p: "/c" }]),
    );
    expect(getRecentFolders()).toEqual(["/a", "/b"]);
  });
});
