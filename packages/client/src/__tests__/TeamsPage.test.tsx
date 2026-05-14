import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

/** Mock data for Team objects. */
const mockTeams = [
  {
    _id: "team-1",
    name: "Alpha Team",
    slug: "alpha-team",
    source: "zip" as const,
    sourceMeta: { originalName: "alpha.zip" },
    fsPath: "/data/teams/alpha-team",
    claudeMdPreview: "# Alpha\nA test team for testing",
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
];

/** Default mock store values. */
const mockStoreDefaults = {
  teams: [] as typeof mockTeams,
  selectedTeamId: null as string | null,
  selectedTeam: null as (typeof mockTeams[0] & { claudeMdFull: string }) | null,
  isLoading: false,
  error: null as string | null,
  fetchTeams: vi.fn(),
  uploadTeam: vi.fn(),
  importTeam: vi.fn(),
  selectTeam: vi.fn(),
  deleteTeam: vi.fn(),
  clearError: vi.fn(),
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

vi.mock("react-markdown", () => ({
  default: ({ children }: { children: string }) => (
    <div data-testid="markdown">{children}</div>
  ),
}));

import { TeamsPage } from "../pages/TeamsPage";

describe("TeamsPage", () => {
  beforeEach(() => {
    mockStoreState = {
      ...mockStoreDefaults,
      fetchTeams: vi.fn(),
      selectTeam: vi.fn(),
      uploadTeam: vi.fn(),
      importTeam: vi.fn(),
      deleteTeam: vi.fn(),
      clearError: vi.fn(),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("renders 'No Teams Yet' when teams array is empty", () => {
    mockStoreState.teams = [];
    mockStoreState.isLoading = false;

    render(<TeamsPage />);

    expect(screen.getByText("No Offices Yet")).toBeTruthy();
    expect(screen.getByText("Upload your first AI agent office to get started")).toBeTruthy();
    expect(screen.getByText("Upload Office")).toBeTruthy();
  });

  it("renders team cards when teams exist", () => {
    mockStoreState.teams = mockTeams;
    mockStoreState.isLoading = false;

    render(<TeamsPage />);

    expect(screen.getByText("Alpha Team")).toBeTruthy();
    expect(screen.getByText("Beta Team")).toBeTruthy();
    expect(screen.getByText("3 agents")).toBeTruthy();
    expect(screen.getByText("5 agents")).toBeTruthy();
    expect(screen.getByText("ZIP")).toBeTruthy();
    expect(screen.getByText("GIT")).toBeTruthy();
  });

  it("renders 'Loading teams...' when isLoading and teams is empty", () => {
    mockStoreState.teams = [];
    mockStoreState.isLoading = true;

    render(<TeamsPage />);

    expect(screen.getByText("Loading offices...")).toBeTruthy();
  });

  it("clicking a card calls selectTeam with the team ID", () => {
    mockStoreState.teams = mockTeams;
    mockStoreState.isLoading = false;

    render(<TeamsPage />);

    const alphaCard = screen.getByText("Alpha Team").closest(".team-card");
    expect(alphaCard).toBeTruthy();
    fireEvent.click(alphaCard!);

    expect(mockStoreState.selectTeam).toHaveBeenCalledWith("team-1");
  });

  it("calls fetchTeams on mount", () => {
    mockStoreState.teams = [];
    mockStoreState.isLoading = false;

    render(<TeamsPage />);

    expect(mockStoreState.fetchTeams).toHaveBeenCalled();
  });

  it("shows '+ Import Office' button when teams exist", () => {
    mockStoreState.teams = mockTeams;
    mockStoreState.isLoading = false;

    render(<TeamsPage />);

    expect(screen.getByText("+ Import Office")).toBeTruthy();
  });

  it("does not show '+ Import Office' button when no teams", () => {
    mockStoreState.teams = [];
    mockStoreState.isLoading = false;

    render(<TeamsPage />);

    expect(screen.queryByText("+ Import Office")).toBeNull();
  });
});
