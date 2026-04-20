import "./i18n-test-helper";
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, act, waitFor } from "@testing-library/react";
import type { Team, WorkflowNode } from "@o-team/shared";
import { useUIStore } from "../stores/uiStore";
import { useWorkflowStore } from "../stores/workflowStore";
import { useTeamStore } from "../stores/teamStore";
import { useRunStore } from "../stores/runStore";
import { TeamInternalsPanel } from "../components/canvas/TeamInternalsPanel";

const SAMPLE_NODE: WorkflowNode = {
  id: "node-abc",
  teamId: "team-xyz",
  teamSlug: "scout",
  label: "Scout Office",
  position: { x: 0, y: 0 },
  config: {
    command: "",
    workingDir: "",
    readPaths: [],
    writePaths: [],
    autoProceed: false,
    timeoutSeconds: 0,
    envOverrides: {},
    prompt: "",
  },
};

const SAMPLE_TEAM = {
  _id: "team-xyz",
  name: "Scout Office",
  slug: "scout",
  source: "local",
  sourceMeta: {},
  fsPath: "/tmp/scout",
  claudeMdPreview: "",
  agentCount: 2,
  entrySkill: "boss",
  claudeAssets: {
    agents: [
      { name: "backend-engineer", displayName: "Backend Engineer", description: "Writes server code" },
      { name: "frontend-engineer", displayName: "Frontend Engineer", description: "Writes UI" },
    ],
    skills: [
      { name: "boss", displayName: "boss", description: "Coordinator", disableModelInvocation: true },
      { name: "helper", displayName: "helper", description: "Utility", disableModelInvocation: false },
    ],
    rules: [
      { name: "fix-first", displayName: "Fix First", description: "Auto-fix" },
    ],
  },
  createdAt: new Date(),
  updatedAt: new Date(),
} as unknown as Team;

function seedStores(): void {
  useWorkflowStore.setState({ nodes: [SAMPLE_NODE] });
  useTeamStore.setState({ teams: [SAMPLE_TEAM] });
  useRunStore.setState({ activeRun: null });
}

describe("TeamInternalsPanel", () => {
  beforeEach(() => {
    seedStores();
    useUIStore.setState({ teamInternalsNodeId: null });
  });

  afterEach(() => {
    cleanup();
    useUIStore.setState({ teamInternalsNodeId: null });
  });

  it("renders nothing when teamInternalsNodeId is null", () => {
    const { container } = render(<TeamInternalsPanel />);
    expect(container.querySelector("[data-testid=\"team-internals-panel\"]")).toBeNull();
  });

  it("renders the team name and all three sections when opened", () => {
    useUIStore.setState({ teamInternalsNodeId: "node-abc" });
    render(<TeamInternalsPanel />);
    expect(screen.getByTestId("team-internals-panel")).toBeTruthy();
    expect(screen.getByText("Scout Office")).toBeTruthy();
    expect(screen.getAllByTestId("team-internals-agent-row")).toHaveLength(2);
    expect(screen.getAllByTestId("team-internals-skill-row")).toHaveLength(2);
    expect(screen.getAllByTestId("team-internals-rule-row")).toHaveLength(1);
  });

  it("marks skills with disable-model-invocation as entry-point", () => {
    useUIStore.setState({ teamInternalsNodeId: "node-abc" });
    render(<TeamInternalsPanel />);
    const badges = screen.getAllByText(/entry/i);
    expect(badges.length).toBeGreaterThan(0);
  });

  it("closes when the close button is clicked", () => {
    useUIStore.setState({ teamInternalsNodeId: "node-abc" });
    render(<TeamInternalsPanel />);
    fireEvent.click(screen.getByTestId("team-internals-close"));
    expect(useUIStore.getState().teamInternalsNodeId).toBeNull();
  });

  it("shows an unavailable message when the team has no claudeAssets snapshot", () => {
    const legacyTeam = { ...SAMPLE_TEAM, claudeAssets: undefined } as Team;
    useTeamStore.setState({ teams: [legacyTeam] });
    useUIStore.setState({ teamInternalsNodeId: "node-abc" });
    render(<TeamInternalsPanel />);
    expect(screen.getByText(/re-import the team/i)).toBeTruthy();
  });

  it("highlights an agent row when a live agent activity event matches by displayName", async () => {
    useUIStore.setState({ teamInternalsNodeId: "node-abc" });
    useRunStore.setState({
      activeRun: { runId: "run-1", nodes: [{ id: "node-abc" }] } as never,
    });
    render(<TeamInternalsPanel />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent("agent:activity", {
          detail: {
            runId: "run-1",
            nodeId: "node-abc",
            taskId: "task-1",
            agentName: "Backend Engineer",
            agentType: "Backend Engineer",
            description: "Writing API handler",
            status: "running",
            lastTool: "Edit",
          },
        }),
      );
    });
    await waitFor(() => {
      const rows = screen.getAllByTestId("team-internals-agent-row");
      const activeRow = rows.find((r) => r.getAttribute("data-active") === "true");
      expect(activeRow).toBeDefined();
      expect(activeRow!.textContent).toContain("Backend Engineer");
      expect(activeRow!.textContent).toContain("Edit");
    });
  });
});
