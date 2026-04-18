import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Run } from "@o-team/shared";

// Mock CSS
vi.mock("../pages/DashboardPage.css", () => ({}));
vi.mock(
  "../components/dashboard/DashboardRunCard.module.css",
  () => ({ default: {} })
);

vi.mock("../hooks/useDashboardSocket", () => ({
  useDashboardSocket: vi.fn(),
}));

vi.mock("../stores/uiStore", () => ({
  useUIStore: vi.fn((selector: (s: { nodeActivities: Record<string, unknown> }) => unknown) =>
    selector({ nodeActivities: {} })
  ),
}));

// Stable mutable state for the mock store
let mockDashboardRuns: Run[] = [];
let mockDashboardLoading = false;
let mockHistoryRuns: Run[] = [];
let mockHistoryLoading = false;
const mockFetchDashboardRuns = vi.fn();
const mockFetchHistoryRuns = vi.fn();

vi.mock("../stores/runStore", () => ({
  useRunStore: vi.fn((selector: (s: {
    dashboardRuns: Run[];
    dashboardLoading: boolean;
    historyRuns: Run[];
    historyLoading: boolean;
    fetchDashboardRuns: () => Promise<void>;
    fetchHistoryRuns: (params?: { limit: number }) => Promise<void>;
  }) => unknown) =>
    selector({
      get dashboardRuns() { return mockDashboardRuns; },
      get dashboardLoading() { return mockDashboardLoading; },
      get historyRuns() { return mockHistoryRuns; },
      get historyLoading() { return mockHistoryLoading; },
      fetchDashboardRuns: mockFetchDashboardRuns,
      fetchHistoryRuns: mockFetchHistoryRuns,
    })
  ),
}));

const makeRun = (overrides: Partial<Run> = {}): Run => ({
  _id: "run-abc",
  runId: "2026-03-23-001",
  workflowId: "wf-def456",
  workflowSnapshot: {
    _id: "wf-def456",
    name: "Test Workflow",
    description: "",
    isTemplate: false,
    nodes: [],
    edges: [],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  },
  taskName: "task-001",
  state: "RUNNING" as const,
  workspaceRoot: "/data/runs",
  nodes: [],
  currentNodeIndex: 0,
  startedAt: new Date("2026-03-23T10:00:00Z"),
  finishedAt: null,
  createdAt: new Date("2026-03-23"),
  ...overrides,
});

import { DashboardPage } from "../pages/DashboardPage";

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDashboardRuns = [];
    mockDashboardLoading = false;
    mockHistoryRuns = [];
    mockHistoryLoading = false;
    mockFetchDashboardRuns.mockResolvedValue(undefined);
    mockFetchHistoryRuns.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders Dashboard title", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(screen.getByText("Pipeline Dashboard")).toBeTruthy();
  });

  it("calls fetchDashboardRuns and fetchHistoryRuns on mount", async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockFetchDashboardRuns).toHaveBeenCalledTimes(1);
      expect(mockFetchHistoryRuns).toHaveBeenCalledWith({ limit: 10 });
    });
  });

  it("shows empty state when no active runs", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(screen.getByText("No active pipelines")).toBeTruthy();
  });

  it("shows 'Active Pipelines' section header", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(screen.getByText("Active Pipelines")).toBeTruthy();
  });

  it("shows 'Recently Completed' section header", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(screen.getByText("Recently Completed")).toBeTruthy();
  });

  it("shows 'No recent runs' empty state when historyRuns is empty", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(screen.getByText("No recent runs")).toBeTruthy();
  });

  it("shows loading indicator when dashboardLoading is true", () => {
    mockDashboardLoading = true;

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Loading...")).toBeTruthy();
  });

  it("shows active run cards when dashboardRuns is populated", () => {
    mockDashboardRuns = [makeRun({ runId: "2026-03-23-001" })];

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Test Workflow")).toBeTruthy();
  });

  it("shows count badge next to Active Pipelines when runs exist", () => {
    mockDashboardRuns = [makeRun(), makeRun({ runId: "2026-03-23-002" })];

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    // The count badge shows the number
    expect(screen.getByText("2")).toBeTruthy();
  });

  it("shows history runs when historyRuns is populated", () => {
    mockHistoryRuns = [makeRun({ state: "COMPLETE", finishedAt: new Date("2026-03-23T11:00:00Z") })];

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Test Workflow")).toBeTruthy();
  });
});
