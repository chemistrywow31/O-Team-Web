import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../stores/runStore", () => {
  const store = {
    getState: vi.fn(() => ({
      cancelRun: vi.fn(),
    })),
    setState: vi.fn(),
    subscribe: vi.fn(),
    destroy: vi.fn(),
  };
  return { useRunStore: store };
});

import { useRunStore } from "../stores/runStore";
import { CancelButton } from "../components/execution/CancelButton";

const mockGetState = vi.mocked(useRunStore.getState);

beforeEach(() => {
  vi.clearAllMocks();
  mockGetState.mockReturnValue({
    cancelRun: vi.fn().mockResolvedValue(undefined),
  } as ReturnType<typeof useRunStore.getState>);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CancelButton", () => {
  it("renders when run state is RUNNING", () => {
    render(<CancelButton runId="run-1" runState="RUNNING" />);

    expect(screen.getByText("Cancel")).toBeDefined();
  });

  it("renders null when run state is PAUSED (paused runs use per-node Rerun/Skip, not cancel)", () => {
    const { container } = render(
      <CancelButton runId="run-1" runState="PAUSED" />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("renders null when run state is COMPLETE", () => {
    const { container } = render(
      <CancelButton runId="run-1" runState="COMPLETE" />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("renders null when run state is CANCELLED", () => {
    const { container } = render(
      <CancelButton runId="run-1" runState="CANCELLED" />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("renders null when run state is ERROR", () => {
    const { container } = render(
      <CancelButton runId="run-1" runState="ERROR" />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("shows confirmation dialog on click", async () => {
    render(<CancelButton runId="run-1" runState="RUNNING" />);

    await userEvent.click(screen.getByText("Cancel"));

    expect(screen.getByTestId("confirm-dialog")).toBeDefined();
    expect(
      screen.getByText("Cancel this run? Current process will be killed."),
    ).toBeDefined();
  });

  it("calls cancelRun when user confirms", async () => {
    const mockCancel = vi.fn().mockResolvedValue(undefined);
    mockGetState.mockReturnValue({
      cancelRun: mockCancel,
    } as ReturnType<typeof useRunStore.getState>);

    render(<CancelButton runId="run-1" runState="RUNNING" />);

    await userEvent.click(screen.getByText("Cancel"));
    await userEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    expect(mockCancel).toHaveBeenCalledWith("run-1");
  });

  it("does not call cancelRun when user declines confirmation", async () => {
    const mockCancel = vi.fn();
    mockGetState.mockReturnValue({
      cancelRun: mockCancel,
    } as ReturnType<typeof useRunStore.getState>);

    render(<CancelButton runId="run-1" runState="RUNNING" />);

    await userEvent.click(screen.getByText("Cancel"));
    await userEvent.click(screen.getByTestId("confirm-dialog-cancel"));

    expect(mockCancel).not.toHaveBeenCalled();
  });

  it("shows loading state during cancel", async () => {
    let resolveCancel: () => void;
    const mockCancel = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCancel = resolve;
        }),
    );
    mockGetState.mockReturnValue({
      cancelRun: mockCancel,
    } as ReturnType<typeof useRunStore.getState>);

    render(<CancelButton runId="run-1" runState="RUNNING" />);

    await userEvent.click(screen.getByText("Cancel"));
    await userEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    expect(screen.getByText("Cancelling...")).toBeDefined();
    expect(
      screen.getByText("Cancelling...").closest("button"),
    ).toHaveProperty("disabled", true);

    resolveCancel!();
  });
});
