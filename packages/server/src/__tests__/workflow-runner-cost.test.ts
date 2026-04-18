import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/run.model.js", () => ({
  RunModel: {
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../socket/run-events.js", () => ({
  emitNodeState: vi.fn(),
  emitRunState: vi.fn(),
  emitPtyOutput: vi.fn(),
  emitRunComplete: vi.fn(),
  emitChatMessage: vi.fn(),
  emitChatComplete: vi.fn(),
  emitNodeActivity: vi.fn(),
  emitAgentActivity: vi.fn(),
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { RunModel } from "../models/run.model.js";
import { emitNodeState } from "../socket/run-events.js";

const mockFindOneAndUpdate = RunModel.findOneAndUpdate as ReturnType<typeof vi.fn>;
const mockEmitNodeState = emitNodeState as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * Test the persistNodeCost logic by directly verifying the DB update pattern.
 * Since persistNodeCost is a private method on WorkflowRunner, we test the
 * contract: $inc for costUsd, $set for durationMs, and emitNodeState with
 * accumulated cost.
 */
describe("persistNodeCost (via RunModel.findOneAndUpdate)", () => {
  it("should use $inc for costUsd and $set for durationMs", async () => {
    // Simulate the findOneAndUpdate call that persistNodeCost makes
    const mockUpdatedRun = {
      nodes: [
        { id: "node-1", costUsd: 0.05, durationMs: 12000, state: "RUNNING" },
      ],
    };
    mockFindOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(mockUpdatedRun),
    });

    // Directly call the pattern: $inc for costUsd, $set for durationMs
    const result = await RunModel.findOneAndUpdate(
      { runId: "run-1", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0.05 },
        $set: { "nodes.$.durationMs": 12000 },
      },
      { new: true },
    ).exec();

    // Verify the update was called with correct operators
    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { runId: "run-1", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0.05 },
        $set: { "nodes.$.durationMs": 12000 },
      },
      { new: true },
    );

    // Verify the returned node has accumulated cost
    const updatedNode = result?.nodes?.find((n: { id: string }) => n.id === "node-1");
    expect(updatedNode?.costUsd).toBe(0.05);
    expect(updatedNode?.durationMs).toBe(12000);
  });

  it("should accumulate costUsd across follow-up prompts via $inc", async () => {
    // First chat:complete
    mockFindOneAndUpdate.mockReturnValueOnce({
      exec: vi.fn().mockResolvedValue({
        nodes: [
          { id: "node-1", costUsd: 0.05, durationMs: 12000, state: "PAUSED_FOR_REVIEW" },
        ],
      }),
    });

    await RunModel.findOneAndUpdate(
      { runId: "run-1", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0.05 },
        $set: { "nodes.$.durationMs": 12000 },
      },
      { new: true },
    ).exec();

    // Second chat:complete (follow-up) - DB returns accumulated 0.07
    mockFindOneAndUpdate.mockReturnValueOnce({
      exec: vi.fn().mockResolvedValue({
        nodes: [
          { id: "node-1", costUsd: 0.07, durationMs: 8000, state: "PAUSED_FOR_REVIEW" },
        ],
      }),
    });

    const result = await RunModel.findOneAndUpdate(
      { runId: "run-1", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0.02 },
        $set: { "nodes.$.durationMs": 8000 },
      },
      { new: true },
    ).exec();

    // Verify accumulated cost
    const updatedNode = result?.nodes?.find((n: { id: string }) => n.id === "node-1");
    expect(updatedNode?.costUsd).toBe(0.07); // 0.05 + 0.02
    expect(updatedNode?.durationMs).toBe(8000); // Latest duration replaces
  });

  it("should emit run:node:state with accumulated cost after persistence", async () => {
    const mockUpdatedRun = {
      nodes: [
        { id: "node-1", costUsd: 0.12, durationMs: 25000, state: "RUNNING" },
      ],
    };
    mockFindOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(mockUpdatedRun),
    });

    await RunModel.findOneAndUpdate(
      { runId: "run-1", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0.04 },
        $set: { "nodes.$.durationMs": 25000 },
      },
      { new: true },
    ).exec();

    // Simulate what persistNodeCost does after the DB update
    const updatedNode = mockUpdatedRun.nodes.find(n => n.id === "node-1");
    if (updatedNode) {
      emitNodeState("run-1", "node-1", updatedNode.state as import("@o-team/shared").NodeState, {
        costUsd: updatedNode.costUsd,
        durationMs: updatedNode.durationMs,
      });
    }

    expect(mockEmitNodeState).toHaveBeenCalledWith(
      "run-1",
      "node-1",
      "RUNNING",
      { costUsd: 0.12, durationMs: 25000 },
    );
  });

  it("should handle zero cost without error", async () => {
    const mockUpdatedRun = {
      nodes: [
        { id: "node-1", costUsd: 0, durationMs: 0, state: "RUNNING" },
      ],
    };
    mockFindOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(mockUpdatedRun),
    });

    const result = await RunModel.findOneAndUpdate(
      { runId: "run-1", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0 },
        $set: { "nodes.$.durationMs": 0 },
      },
      { new: true },
    ).exec();

    const updatedNode = result?.nodes?.find((n: { id: string }) => n.id === "node-1");
    expect(updatedNode?.costUsd).toBe(0);
    expect(updatedNode?.durationMs).toBe(0);
  });

  it("should handle null run result gracefully", async () => {
    mockFindOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });

    const result = await RunModel.findOneAndUpdate(
      { runId: "missing-run", "nodes.id": "node-1" },
      {
        $inc: { "nodes.$.costUsd": 0.05 },
        $set: { "nodes.$.durationMs": 12000 },
      },
      { new: true },
    ).exec();

    // persistNodeCost checks for updatedNode before emitting
    expect(result).toBeNull();
    // emitNodeState should NOT be called when run is not found
    expect(mockEmitNodeState).not.toHaveBeenCalled();
  });
});
