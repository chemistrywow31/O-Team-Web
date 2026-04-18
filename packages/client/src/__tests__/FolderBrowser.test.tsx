import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, act } from "@testing-library/react";
import type { FsBrowseResponse } from "@o-team/shared";

const mockFetchDirectories = vi.fn<(dirPath?: string) => Promise<FsBrowseResponse>>();

vi.mock("../lib/fs-api", () => ({
  fetchDirectories: (...args: unknown[]) => mockFetchDirectories(...(args as [string?])),
}));

import { FolderBrowser } from "../components/teams/FolderBrowser";

const homeResponse: FsBrowseResponse = {
  currentPath: "/Users/wow",
  entries: [
    { name: "wrk", path: "/Users/wow/wrk", hasChildren: true },
    { name: "docs", path: "/Users/wow/docs", hasChildren: false },
  ],
};

const wrkResponse: FsBrowseResponse = {
  currentPath: "/Users/wow/wrk",
  entries: [
    { name: "project-a", path: "/Users/wow/wrk/project-a", hasChildren: true },
    { name: "project-b", path: "/Users/wow/wrk/project-b", hasChildren: false },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockFetchDirectories.mockResolvedValue(homeResponse);
});

afterEach(() => {
  cleanup();
});

describe("FolderBrowser", () => {
  it("renders breadcrumb segments and folder names after initial load", async () => {
    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("wrk")).toBeTruthy();
    });

    // Breadcrumb segments for /Users/wow -- "/" appears in breadcrumb and separators
    const slashButtons = screen.getAllByText("/");
    expect(slashButtons.length).toBeGreaterThanOrEqual(1);

    // Breadcrumb text segments
    expect(screen.getByText("Users")).toBeTruthy();
    expect(screen.getByText("wow")).toBeTruthy();

    // Folder entries
    expect(screen.getByText("wrk")).toBeTruthy();
    expect(screen.getByText("docs")).toBeTruthy();
  });

  it("calls onSelect with absolute path when a folder name is clicked", async () => {
    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("wrk")).toBeTruthy();
    });

    fireEvent.click(screen.getByText("wrk"));

    expect(onSelect).toHaveBeenCalledWith("/Users/wow/wrk");
  });

  it("expands folder when chevron is clicked and shows children", async () => {
    mockFetchDirectories
      .mockResolvedValueOnce(homeResponse)
      .mockResolvedValueOnce(wrkResponse);

    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("wrk")).toBeTruthy();
    });

    const expandBtn = screen.getByLabelText("Expand wrk");
    await act(async () => {
      fireEvent.click(expandBtn);
    });

    await waitFor(() => {
      expect(screen.getByText("project-a")).toBeTruthy();
    });

    expect(mockFetchDirectories).toHaveBeenCalledWith("/Users/wow/wrk");
    expect(screen.getByText("project-b")).toBeTruthy();
  });

  it("collapses folder when chevron is clicked again", async () => {
    mockFetchDirectories
      .mockResolvedValueOnce(homeResponse)
      .mockResolvedValueOnce(wrkResponse);

    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("wrk")).toBeTruthy();
    });

    // Expand
    const expandBtn = screen.getByLabelText("Expand wrk");
    await act(async () => {
      fireEvent.click(expandBtn);
    });

    await waitFor(() => {
      expect(screen.getByText("project-a")).toBeTruthy();
    });

    // Collapse
    const collapseBtn = screen.getByLabelText("Collapse wrk");
    await act(async () => {
      fireEvent.click(collapseBtn);
    });

    expect(screen.queryByText("project-a")).toBeNull();
  });

  it("shows 'No subdirectories' when expanding a folder with no children", async () => {
    const responseWithExpandable: FsBrowseResponse = {
      currentPath: "/Users/wow",
      entries: [
        { name: "empty-dir", path: "/Users/wow/empty-dir", hasChildren: true },
      ],
    };

    mockFetchDirectories
      .mockResolvedValueOnce(responseWithExpandable)
      .mockResolvedValueOnce({ currentPath: "/Users/wow/empty-dir", entries: [] });

    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("empty-dir")).toBeTruthy();
    });

    const expandBtn = screen.getByLabelText("Expand empty-dir");
    await act(async () => {
      fireEvent.click(expandBtn);
    });

    await waitFor(() => {
      expect(screen.getByText("No subdirectories")).toBeTruthy();
    });
  });

  it("navigates when a breadcrumb segment is clicked", async () => {
    const usersResponse: FsBrowseResponse = {
      currentPath: "/Users",
      entries: [
        { name: "wow", path: "/Users/wow", hasChildren: true },
        { name: "guest", path: "/Users/guest", hasChildren: false },
      ],
    };

    mockFetchDirectories
      .mockResolvedValueOnce(homeResponse)
      .mockResolvedValueOnce(usersResponse);

    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("wrk")).toBeTruthy();
    });

    // Click the "Users" breadcrumb to navigate to /Users
    const usersBreadcrumb = screen.getByText("Users");
    await act(async () => {
      fireEvent.click(usersBreadcrumb);
    });

    expect(mockFetchDirectories).toHaveBeenCalledWith("/Users");

    await waitFor(() => {
      expect(screen.getByText("guest")).toBeTruthy();
    });
  });

  it("shows loading state when directory is being fetched", async () => {
    let resolvePromise: (value: FsBrowseResponse) => void;
    const pendingPromise = new Promise<FsBrowseResponse>((resolve) => {
      resolvePromise = resolve;
    });
    mockFetchDirectories.mockReturnValue(pendingPromise);

    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    expect(screen.getByText("Loading...")).toBeTruthy();

    // Resolve to avoid hanging promise
    await act(async () => {
      resolvePromise!(homeResponse);
    });
  });

  it("shows error message when API call fails", async () => {
    mockFetchDirectories.mockRejectedValue(new Error("Permission denied"));

    const onSelect = vi.fn();
    render(<FolderBrowser onSelect={onSelect} />);

    await waitFor(() => {
      expect(screen.getByText("Permission denied")).toBeTruthy();
    });
  });
});
