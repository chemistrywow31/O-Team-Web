import "../../src/__tests__/i18n-test-helper";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ActivityMonitor } from "../components/chat/ActivityMonitor";
import type { ActiveTool, ActiveAgent } from "../hooks/useChat";

afterEach(() => {
  cleanup();
});

const makeAgent = (overrides?: Partial<ActiveAgent>): ActiveAgent => ({
  taskId: "task-1",
  agentName: "backend-engineer",
  agentType: "Backend Engineer",
  description: "Reading configuration",
  status: "running",
  ...overrides,
});

const makeTool = (toolName = "Read"): ActiveTool => ({
  toolName,
  startedAt: new Date(),
});

describe("ActivityMonitor", () => {
  it("renders nothing when both activeTools and activeAgents are empty", () => {
    const { container } = render(
      <ActivityMonitor activeTools={[]} activeAgents={[]} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders monitor when activeTools has entries", () => {
    render(<ActivityMonitor activeTools={[makeTool()]} activeAgents={[]} />);
    expect(screen.getByTestId("activity-monitor")).toBeDefined();
  });

  it("renders monitor when activeAgents has entries", () => {
    render(<ActivityMonitor activeTools={[]} activeAgents={[makeAgent()]} />);
    expect(screen.getByTestId("activity-monitor")).toBeDefined();
  });

  it("shows agent name in agent card", () => {
    render(
      <ActivityMonitor
        activeTools={[]}
        activeAgents={[makeAgent({ agentName: "frontend-engineer" })]}
      />
    );
    expect(screen.getByText("frontend-engineer")).toBeDefined();
  });

  it("shows last tool in agent card when provided", () => {
    render(
      <ActivityMonitor
        activeTools={[]}
        activeAgents={[makeAgent({ lastTool: "Bash" })]}
      />
    );
    expect(screen.getByText(/Bash/)).toBeDefined();
  });

  it("shows token count in agent card when provided and > 0", () => {
    render(
      <ActivityMonitor
        activeTools={[]}
        activeAgents={[makeAgent({ tokenCount: 12345 })]}
      />
    );
    expect(screen.getByText(/12,345 tokens/)).toBeDefined();
  });

  it("does not show token count when tokenCount is 0", () => {
    render(
      <ActivityMonitor
        activeTools={[]}
        activeAgents={[makeAgent({ tokenCount: 0 })]}
      />
    );
    expect(screen.queryByText(/tokens/)).toBeNull();
  });

  it("does not show token count when tokenCount is undefined", () => {
    render(
      <ActivityMonitor
        activeTools={[]}
        activeAgents={[makeAgent({ tokenCount: undefined })]}
      />
    );
    expect(screen.queryByText(/tokens/)).toBeNull();
  });

  it("renders multiple agent cards", () => {
    render(
      <ActivityMonitor
        activeTools={[]}
        activeAgents={[
          makeAgent({ taskId: "t1", agentName: "agent-a" }),
          makeAgent({ taskId: "t2", agentName: "agent-b" }),
        ]}
      />
    );
    expect(screen.getByText("agent-a")).toBeDefined();
    expect(screen.getByText("agent-b")).toBeDefined();
  });

  it("shows tool chips when only tools active and no agents", () => {
    render(
      <ActivityMonitor activeTools={[makeTool("Edit")]} activeAgents={[]} />
    );
    expect(screen.getByText("Edit")).toBeDefined();
  });

  it("hides tool chips when agents are active", () => {
    render(
      <ActivityMonitor
        activeTools={[makeTool("Bash")]}
        activeAgents={[makeAgent()]}
      />
    );
    // Tool chip should NOT be rendered — agents take priority in display
    expect(screen.queryByText("Bash")).toBeNull();
  });
});
