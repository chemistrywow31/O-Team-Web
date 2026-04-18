import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { Run } from "@o-team/shared";

// Mock CSS modules
vi.mock(
  "../components/dashboard/DashboardRunCard.module.css",
  () => ({ default: {} })
);

vi.mock("../stores/uiStore", () => ({
  useUIStore: vi.fn((selector: (s: { nodeActivities: Record<string, { toolName: string } | null> }) => unknown) =>
    selector({ nodeActivities: {} })
  ),
}));

const makeRun = (overrides: Partial<Run> = {}): Run => ({
  _id: "run-abc",
  runId: "2026-03-23-001",
  workflowId: "wf-def456",
  workflowSnapshot: {
    _id: "wf-def456",
    name: "My Test Workflow",
    description: "",
    isTemplate: false,
    nodes: [],
    edges: [],
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  },
  taskName: "task-001",
  state: "RUNNING" as const,
  workspaceRoot: "/data/runs/2026-03-23-001/workspace",
  nodes: [
    {
      id: "node-1",
      teamId: "team-abc",
      teamSlug: "test-team",
      label: "Backend Agent",
      state: "RUNNING" as const,
      autoProceed: false,
      command: "echo hello",
      workingDir: "",
      timeoutSeconds: 300,
      log: {
        rawLogPath: "",
        cleanLogPath: "",
        exitCode: null,
        startedAt: null,
        finishedAt: null,
      },
      costUsd: 0,
      durationMs: 0,
    },
    {
      id: "node-2",
      teamId: "team-abc",
      teamSlug: "test-team",
      label: "Frontend Agent",
      state: "PENDING" as const,
      autoProceed: false,
      command: "echo world",
      workingDir: "",
      timeoutSeconds: 300,
      log: {
        rawLogPath: "",
        cleanLogPath: "",
        exitCode: null,
        startedAt: null,
        finishedAt: null,
      },
      costUsd: 0,
      durationMs: 0,
    },
  ],
  currentNodeIndex: 0,
  startedAt: new Date("2026-03-23T10:00:00Z"),
  finishedAt: null,
  createdAt: new Date("2026-03-23"),
  ...overrides,
});

import { DashboardRunCard } from "../components/dashboard/DashboardRunCard";

describe("DashboardRunCard", () => {
  const onNavigate = vi.fn();
  const onCancel = vi.fn();
  const onDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the workflow name", () => {
    render(
      <DashboardRunCard
        run={makeRun()}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText("My Test Workflow")).toBeTruthy();
  });

  it("renders node progress as completed/total nodes", () => {
    const run = makeRun();
    // node-1 is RUNNING (not complete), node-2 is PENDING — 0 completed
    render(
      <DashboardRunCard
        run={run}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    // Should show something like "0/2 nodes"
    expect(screen.getByText(/0\/2/)).toBeTruthy();
  });

  it("renders completed node count correctly", () => {
    const run = makeRun({
      nodes: [
        {
          id: "node-1",
          teamId: "t",
          teamSlug: "ts",
          label: "Node 1",
          state: "COMPLETE" as const,
          autoProceed: false,
          command: "echo",
          workingDir: "",
          timeoutSeconds: 300,
          log: { rawLogPath: "", cleanLogPath: "", exitCode: 0, startedAt: null, finishedAt: null },
          costUsd: 0,
          durationMs: 0,
        },
        {
          id: "node-2",
          teamId: "t",
          teamSlug: "ts",
          label: "Node 2",
          state: "RUNNING" as const,
          autoProceed: false,
          command: "echo",
          workingDir: "",
          timeoutSeconds: 300,
          log: { rawLogPath: "", cleanLogPath: "", exitCode: null, startedAt: null, finishedAt: null },
          costUsd: 0,
          durationMs: 0,
        },
      ],
    });
    render(
      <DashboardRunCard
        run={run}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText(/1\/2/)).toBeTruthy();
  });

  it("shows 'Go to Canvas' button and calls onNavigate with workflowId on click", () => {
    render(
      <DashboardRunCard
        run={makeRun()}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    const goToCanvasBtn = screen.getByText("Go to Canvas");
    fireEvent.click(goToCanvasBtn);
    expect(onNavigate).toHaveBeenCalledWith("wf-def456");
  });

  it("shows Cancel button for RUNNING state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "RUNNING" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByRole("button", { name: /cancel/i })).toBeTruthy();
  });

  it("shows Cancel button for PAUSED state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "PAUSED" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByRole("button", { name: /cancel/i })).toBeTruthy();
  });

  it("calls onCancel with runId when Cancel is clicked", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "RUNNING" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledWith("2026-03-23-001");
  });

  it("does NOT show Cancel for COMPLETE state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "COMPLETE" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.queryByRole("button", { name: /cancel/i })).toBeNull();
  });

  it("shows Delete button for COMPLETE state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "COMPLETE" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByRole("button", { name: /delete/i })).toBeTruthy();
  });

  it("shows Delete button for ERROR state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "ERROR" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByRole("button", { name: /delete/i })).toBeTruthy();
  });

  it("shows Delete button for CANCELLED state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "CANCELLED" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByRole("button", { name: /delete/i })).toBeTruthy();
  });

  it("does NOT show Delete for RUNNING state", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "RUNNING" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
  });

  it("calls onDelete with runId when Delete is clicked", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "COMPLETE" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith("2026-03-23-001");
  });

  it("renders run state with accessible aria-label via RunStatusIcon", () => {
    render(
      <DashboardRunCard
        run={makeRun({ state: "RUNNING" })}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    // RunStatusIcon renders with role="img" aria-label={state}
    expect(screen.getByRole("img", { name: "RUNNING" })).toBeTruthy();
  });

  it("shows current node label", () => {
    render(
      <DashboardRunCard
        run={makeRun()}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText(/Backend Agent/)).toBeTruthy();
  });

  it("shows active tool from nodeActivities when available", async () => {
    const { useUIStore: mockUseUIStore } = await import("../stores/uiStore");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.mocked(mockUseUIStore).mockImplementation((selector: (s: any) => unknown) =>
      selector({ nodeActivities: { "node-1": { toolName: "Read" } } })
    );

    render(
      <DashboardRunCard
        run={makeRun()}
        onNavigate={onNavigate}
        onCancel={onCancel}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText(/Read/)).toBeTruthy();
  });
});
