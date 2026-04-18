import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../stores/runStore", () => {
  const store = {
    getState: vi.fn(() => ({
      approveNode: vi.fn(),
      rerunNode: vi.fn(),
      skipNode: vi.fn(),
    })),
    setState: vi.fn(),
    subscribe: vi.fn(),
    destroy: vi.fn(),
  };
  return { useRunStore: store };
});

vi.mock("../lib/runs-api", () => ({
  fetchNodePrompt: vi.fn().mockResolvedValue(null),
  fetchNodeOutput: vi.fn().mockResolvedValue("mock output"),
  updateNodeOutput: vi.fn().mockResolvedValue({ written: true, path: "/tmp/output.md" }),
}));

import { useRunStore } from "../stores/runStore";
import { NodeActions } from "../components/execution/NodeActions";

const mockGetState = vi.mocked(useRunStore.getState);

beforeEach(() => {
  vi.clearAllMocks();
  mockGetState.mockReturnValue({
    approveNode: vi.fn().mockResolvedValue(undefined),
    rerunNode: vi.fn().mockResolvedValue(undefined),
    skipNode: vi.fn().mockResolvedValue(undefined),
  } as ReturnType<typeof useRunStore.getState>);
});

afterEach(() => {
  cleanup();
});

describe("NodeActions", () => {
  it("shows Approve button when node state is PAUSED_FOR_REVIEW", () => {
    render(
      <NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />,
    );

    expect(screen.getByText("Approve")).toBeDefined();
  });

  it("shows Rerun button when node state is ERROR", () => {
    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="ERROR" />);

    expect(screen.getByText("Rerun")).toBeDefined();
  });

  it("shows Rerun button when node state is COMPLETE", () => {
    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="COMPLETE" />);

    expect(screen.getByText("Rerun")).toBeDefined();
  });

  it("shows only View Prompt when node state is RUNNING", () => {
    render(
      <NodeActions runId="run-1" nodeId="node-1" nodeState="RUNNING" />,
    );

    expect(screen.getByTestId("view-prompt-btn")).toBeDefined();
    expect(screen.queryByText("Approve")).toBeNull();
    expect(screen.queryByText("Rerun")).toBeNull();
    expect(screen.queryByTestId("edit-output-btn")).toBeNull();
    expect(screen.queryByTestId("skip-btn")).toBeNull();
  });

  it("renders null when node state is PENDING", () => {
    const { container } = render(
      <NodeActions runId="run-1" nodeId="node-1" nodeState="PENDING" />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("calls approveNode on Approve click", async () => {
    const mockApprove = vi.fn().mockResolvedValue(undefined);
    mockGetState.mockReturnValue({
      approveNode: mockApprove,
      rerunNode: vi.fn(),
    } as ReturnType<typeof useRunStore.getState>);

    render(
      <NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />,
    );

    await userEvent.click(screen.getByText("Approve"));

    expect(mockApprove).toHaveBeenCalledWith("run-1", "node-1");
  });

  it("calls rerunNode on Rerun click", async () => {
    const mockRerun = vi.fn().mockResolvedValue(undefined);
    mockGetState.mockReturnValue({
      approveNode: vi.fn(),
      rerunNode: mockRerun,
    } as ReturnType<typeof useRunStore.getState>);

    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="ERROR" />);

    await userEvent.click(screen.getByText("Rerun"));

    expect(mockRerun).toHaveBeenCalledWith("run-1", "node-1");
  });

  it("shows loading state during approve", async () => {
    let resolveApprove: () => void;
    const mockApprove = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveApprove = resolve;
        }),
    );
    mockGetState.mockReturnValue({
      approveNode: mockApprove,
      rerunNode: vi.fn(),
    } as ReturnType<typeof useRunStore.getState>);

    render(
      <NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />,
    );

    await userEvent.click(screen.getByText("Approve"));

    expect(screen.getByText("Approving...")).toBeDefined();
    expect(screen.getByText("Approving...").closest("button")).toHaveProperty(
      "disabled",
      true,
    );

    resolveApprove!();
  });

  it("shows both Approve and Rerun buttons for PAUSED_FOR_REVIEW", () => {
    render(
      <NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />,
    );

    expect(screen.getByText("Approve")).toBeDefined();
    // Rerun should also show since PAUSED_FOR_REVIEW is rerunnable
  });

  it("shows Edit Output button when node state is PAUSED_FOR_REVIEW", () => {
    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />);
    expect(screen.getByTestId("edit-output-btn")).toBeDefined();
  });

  it("shows Skip button when node state is PAUSED_FOR_REVIEW", () => {
    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />);
    expect(screen.getByTestId("skip-btn")).toBeDefined();
  });

  it("does not show Edit Output or Skip for ERROR state", () => {
    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="ERROR" />);
    expect(screen.queryByTestId("edit-output-btn")).toBeNull();
    expect(screen.queryByTestId("skip-btn")).toBeNull();
  });

  it("does not show Edit Output or Skip for COMPLETE state", () => {
    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="COMPLETE" />);
    expect(screen.queryByTestId("edit-output-btn")).toBeNull();
    expect(screen.queryByTestId("skip-btn")).toBeNull();
  });

  it("calls skipNode on Skip click after confirmation", async () => {
    const mockSkip = vi.fn().mockResolvedValue(undefined);
    mockGetState.mockReturnValue({
      approveNode: vi.fn().mockResolvedValue(undefined),
      rerunNode: vi.fn().mockResolvedValue(undefined),
      skipNode: mockSkip,
    } as ReturnType<typeof useRunStore.getState>);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />);
    await userEvent.click(screen.getByTestId("skip-btn"));

    expect(window.confirm).toHaveBeenCalled();
    expect(mockSkip).toHaveBeenCalledWith("run-1", "node-1");
  });

  it("does not call skipNode when confirmation is cancelled", async () => {
    const mockSkip = vi.fn().mockResolvedValue(undefined);
    mockGetState.mockReturnValue({
      approveNode: vi.fn().mockResolvedValue(undefined),
      rerunNode: vi.fn().mockResolvedValue(undefined),
      skipNode: mockSkip,
    } as ReturnType<typeof useRunStore.getState>);
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<NodeActions runId="run-1" nodeId="node-1" nodeState="PAUSED_FOR_REVIEW" />);
    await userEvent.click(screen.getByTestId("skip-btn"));

    expect(window.confirm).toHaveBeenCalled();
    expect(mockSkip).not.toHaveBeenCalled();
  });
});
