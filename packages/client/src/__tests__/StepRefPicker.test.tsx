import "./i18n-test-helper";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import type { WorkflowNode } from "@o-team/shared";
import { StepRefPicker } from "../components/canvas/StepRefPicker";

function mkNode(id: string, label: string, slug: string): WorkflowNode {
  return {
    id,
    teamId: `team-${id}`,
    teamSlug: slug,
    label,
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
}

describe("StepRefPicker", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders empty state when there are no prior nodes", () => {
    render(<StepRefPicker priorNodes={[]} onPick={() => {}} onClose={() => {}} />);
    expect(screen.getByText(/first node/i)).toBeTruthy();
  });

  it("renders a row per prior node with {{step:N}} tokens in order", () => {
    const priorNodes = [
      mkNode("n1", "Scout", "scout-team"),
      mkNode("n2", "Analyst", "analyst-team"),
    ];
    render(<StepRefPicker priorNodes={priorNodes} onPick={() => {}} onClose={() => {}} />);
    expect(screen.getByText("{{step:1}}")).toBeTruthy();
    expect(screen.getByText("{{step:2}}")).toBeTruthy();
    expect(screen.getByText("Scout")).toBeTruthy();
    expect(screen.getByText("Analyst")).toBeTruthy();
  });

  it("fires onPick with the matching token when a row is clicked", () => {
    const onPick = vi.fn();
    const priorNodes = [
      mkNode("n1", "Scout", "scout-team"),
      mkNode("n2", "Analyst", "analyst-team"),
    ];
    render(<StepRefPicker priorNodes={priorNodes} onPick={onPick} onClose={() => {}} />);
    fireEvent.click(screen.getByTestId("step-ref-pick-2"));
    expect(onPick).toHaveBeenCalledWith("{{step:2}}");
  });
});
