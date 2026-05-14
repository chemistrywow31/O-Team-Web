import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

/** Mock data for Team objects. */
const mockTeams = [
  {
    _id: "team-1",
    name: "Alpha Team",
    slug: "alpha-team",
    source: "zip" as const,
    sourceMeta: { originalName: "alpha.zip" },
    fsPath: "/data/teams/alpha-team",
    claudeMdPreview: "# Alpha\nA test team",
    agentCount: 3,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  },
  {
    _id: "team-2",
    name: "Beta Team",
    slug: "beta-team",
    source: "git" as const,
    sourceMeta: { gitUrl: "https://github.com/user/beta.git" },
    fsPath: "/data/teams/beta-team",
    claudeMdPreview: "# Beta\nAnother test team",
    agentCount: 5,
    createdAt: new Date("2026-02-01"),
    updatedAt: new Date("2026-02-01"),
  },
  {
    _id: "team-3",
    name: "Gamma Squad",
    slug: "gamma-squad",
    source: "local" as const,
    sourceMeta: { localPath: "/home/user/gamma" },
    fsPath: "/data/teams/gamma-squad",
    claudeMdPreview: "# Gamma",
    agentCount: 2,
    createdAt: new Date("2026-03-01"),
    updatedAt: new Date("2026-03-01"),
  },
];

/** Default mock store values. */
const mockStoreDefaults = {
  teams: [] as typeof mockTeams,
  isLoading: false,
  fetchTeams: vi.fn(),
};

let mockStoreState = { ...mockStoreDefaults };

vi.mock("../stores/teamStore", () => ({
  useTeamStore: (selector?: (state: typeof mockStoreState) => unknown) => {
    if (typeof selector === "function") {
      return selector(mockStoreState);
    }
    return mockStoreState;
  },
}));

import { TeamLibraryPanel } from "../components/canvas/TeamLibraryPanel";
import { LibraryTeamCard } from "../components/canvas/LibraryTeamCard";

describe("TeamLibraryPanel", () => {
  beforeEach(() => {
    mockStoreState = {
      ...mockStoreDefaults,
      fetchTeams: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("renders team cards when teams exist", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    expect(screen.getByText("Alpha Team")).toBeTruthy();
    expect(screen.getByText("Beta Team")).toBeTruthy();
    expect(screen.getByText("Gamma Squad")).toBeTruthy();
  });

  it("shows 'No teams yet' message when teams array is empty", () => {
    mockStoreState.teams = [];

    render(<TeamLibraryPanel />);

    expect(
      screen.getByText("No offices yet. Import offices from the Offices page.")
    ).toBeTruthy();
  });

  it("filters teams by name (case insensitive)", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    const searchInput = screen.getByPlaceholderText("Search offices...");
    fireEvent.change(searchInput, { target: { value: "alpha" } });

    expect(screen.getByText("Alpha Team")).toBeTruthy();
    expect(screen.queryByText("Beta Team")).toBeNull();
    expect(screen.queryByText("Gamma Squad")).toBeNull();
  });

  it("filters teams by slug", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    const searchInput = screen.getByPlaceholderText("Search offices...");
    fireEvent.change(searchInput, { target: { value: "gamma-squad" } });

    expect(screen.getByText("Gamma Squad")).toBeTruthy();
    expect(screen.queryByText("Alpha Team")).toBeNull();
  });

  it("shows 'No teams found' when search has no results", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    const searchInput = screen.getByPlaceholderText("Search offices...");
    fireEvent.change(searchInput, { target: { value: "nonexistent" } });

    expect(screen.getByText("No offices found")).toBeTruthy();
  });

  it("collapse toggle hides team list", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    // Initially expanded
    expect(screen.getByText("Office Library")).toBeTruthy();
    expect(screen.getByText("Alpha Team")).toBeTruthy();

    // Click collapse button
    const collapseBtn = screen.getByLabelText("Collapse library");
    fireEvent.click(collapseBtn);

    // Team list should be hidden
    expect(screen.queryByText("Office Library")).toBeNull();
    expect(screen.queryByText("Alpha Team")).toBeNull();

    // Expand button should be visible
    const expandBtn = screen.getByLabelText("Expand library");
    expect(expandBtn).toBeTruthy();
  });

  it("expand toggle restores team list", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    // Collapse
    fireEvent.click(screen.getByLabelText("Collapse library"));
    expect(screen.queryByText("Alpha Team")).toBeNull();

    // Expand
    fireEvent.click(screen.getByLabelText("Expand library"));
    expect(screen.getByText("Alpha Team")).toBeTruthy();
    expect(screen.getByText("Office Library")).toBeTruthy();
  });

  it("calls fetchTeams on mount when teams array is empty", async () => {
    mockStoreState.teams = [];

    render(<TeamLibraryPanel />);

    await waitFor(() => {
      expect(mockStoreState.fetchTeams).toHaveBeenCalled();
    });
  });

  it("has collapsed modifier class when collapsed", () => {
    mockStoreState.teams = mockTeams;

    render(<TeamLibraryPanel />);

    const panel = screen.getByTestId("team-library-panel");
    expect(panel.className).toContain("team-library");
    expect(panel.className).not.toContain("team-library--collapsed");

    fireEvent.click(screen.getByLabelText("Collapse library"));

    expect(panel.className).toContain("team-library--collapsed");
  });
});

describe("LibraryTeamCard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders team name, source badge, and agent count", () => {
    render(<LibraryTeamCard team={mockTeams[0]} />);

    expect(screen.getByText("Alpha Team")).toBeTruthy();
    expect(screen.getByText("ZIP")).toBeTruthy();
    expect(screen.getByText("3 agents")).toBeTruthy();
  });

  it("sets correct dataTransfer on drag start", () => {
    render(<LibraryTeamCard team={mockTeams[0]} />);

    const card = screen.getByText("Alpha Team").closest(".library-card")!;

    const setDataMock = vi.fn();
    let effectAllowedValue = "";
    const dataTransfer = {
      setData: setDataMock,
      get effectAllowed() {
        return effectAllowedValue;
      },
      set effectAllowed(value: string) {
        effectAllowedValue = value;
      },
    };

    const event = new Event("dragstart", { bubbles: true });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    card.dispatchEvent(event);

    expect(setDataMock).toHaveBeenCalledWith(
      "application/oteam-team",
      JSON.stringify({
        teamId: "team-1",
        teamSlug: "alpha-team",
        teamName: "Alpha Team",
      })
    );
    expect(effectAllowedValue).toBe("move");
  });

  it("has draggable attribute set to true", () => {
    render(<LibraryTeamCard team={mockTeams[0]} />);

    const card = screen.getByText("Alpha Team").closest(".library-card")!;
    expect(card.getAttribute("draggable")).toBe("true");
  });

  it("shows correct source badge for git team", () => {
    render(<LibraryTeamCard team={mockTeams[1]} />);

    expect(screen.getByText("GIT")).toBeTruthy();
    const badge = screen.getByText("GIT");
    expect(badge.className).toContain("library-card__source--git");
  });

  it("shows correct source badge for local team", () => {
    render(<LibraryTeamCard team={mockTeams[2]} />);

    expect(screen.getByText("LOCAL")).toBeTruthy();
    const badge = screen.getByText("LOCAL");
    expect(badge.className).toContain("library-card__source--local");
  });
});
