import "./i18n-test-helper";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { AgentNode } from "../components/canvas/AgentNode";
import type { AgentNodeData } from "../components/canvas/AgentNode";
import type { NodeConfig } from "@o-team/shared";

/** Helper to build minimal NodeProps-compatible props for AgentNode. */
function makeProps(overrides?: {
  data?: Partial<AgentNodeData>;
  selected?: boolean;
}) {
  const defaultConfig: NodeConfig = {
    command: "claude --chat",
    workingDir: "/workspace",
    readPaths: [],
    writePaths: [],
    autoProceed: false,
    timeoutSeconds: 300,
    envOverrides: {},
  };

  const data: AgentNodeData = {
    teamId: "team-1",
    teamSlug: "my-team",
    label: "My Team",
    config: defaultConfig,
    ...overrides?.data,
  };

  // React Flow NodeProps shape (minimal subset needed for rendering)
  return {
    id: "node-1",
    data,
    selected: overrides?.selected ?? false,
    type: "agentNode",
    isConnectable: true,
    zIndex: 0,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
  } as Parameters<typeof AgentNode>[0];
}

describe("AgentNode", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders teamSlug text", () => {
    const props = makeProps({ data: { teamSlug: "alpha-squad" } });
    render(
      <ReactFlowProvider>
        <AgentNode {...props} />
      </ReactFlowProvider>
    );
    expect(screen.getByText("alpha-squad")).toBeTruthy();
  });

  it("renders label text", () => {
    const props = makeProps({ data: { label: "Backend Crew" } });
    render(
      <ReactFlowProvider>
        <AgentNode {...props} />
      </ReactFlowProvider>
    );
    expect(screen.getByText("Backend Crew")).toBeTruthy();
  });

  it("shows AUTO badge when config.autoProceed is true", () => {
    const props = makeProps({
      data: {
        config: {
          command: "run",
          workingDir: "/",
          readPaths: [],
          writePaths: [],
          autoProceed: true,
          timeoutSeconds: 300,
          envOverrides: {},
        },
      },
    });
    render(
      <ReactFlowProvider>
        <AgentNode {...props} />
      </ReactFlowProvider>
    );
    expect(screen.getByText("AUTO")).toBeTruthy();
    expect(screen.getByTitle("Auto Proceed")).toBeTruthy();
  });

  it("does NOT show AUTO badge when config.autoProceed is false", () => {
    const props = makeProps({
      data: {
        config: {
          command: "run",
          workingDir: "/",
          readPaths: [],
          writePaths: [],
          autoProceed: false,
          timeoutSeconds: 300,
          envOverrides: {},
        },
      },
    });
    render(
      <ReactFlowProvider>
        <AgentNode {...props} />
      </ReactFlowProvider>
    );
    expect(screen.queryByText("AUTO")).toBeNull();
  });

  it("adds agent-node--selected class when selected prop is true", () => {
    const props = makeProps({ selected: true });
    const { container } = render(
      <ReactFlowProvider>
        <AgentNode {...props} />
      </ReactFlowProvider>
    );
    const nodeEl = container.querySelector(".agent-node");
    expect(nodeEl?.classList.contains("agent-node--selected")).toBe(true);
  });

  it("does not add agent-node--selected class when not selected", () => {
    const props = makeProps({ selected: false });
    const { container } = render(
      <ReactFlowProvider>
        <AgentNode {...props} />
      </ReactFlowProvider>
    );
    const nodeEl = container.querySelector(".agent-node");
    expect(nodeEl?.classList.contains("agent-node--selected")).toBe(false);
  });
});
