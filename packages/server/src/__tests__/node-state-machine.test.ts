import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/run.model.js", () => ({
  RunModel: {
    findOneAndUpdate: vi.fn(),
  },
}));

vi.mock("../socket/run-events.js", () => ({
  emitNodeState: vi.fn(),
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
import {
  VALID_TRANSITIONS,
  validateTransition,
  transitionNode,
} from "../runner/node-state-machine.js";

const mockFindOneAndUpdate = RunModel.findOneAndUpdate as ReturnType<typeof vi.fn>;
const mockEmitNodeState = emitNodeState as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("VALID_TRANSITIONS", () => {
  it("is a Map of NodeState to NodeState[]", () => {
    expect(VALID_TRANSITIONS).toBeInstanceOf(Map);
    expect(VALID_TRANSITIONS.size).toBeGreaterThan(0);
  });
});

describe("validateTransition", () => {
  // Valid transitions
  it("PENDING -> RUNNING is valid", () => {
    expect(validateTransition("PENDING", "RUNNING")).toBe(true);
  });

  it("PENDING -> SKIPPED is valid", () => {
    expect(validateTransition("PENDING", "SKIPPED")).toBe(true);
  });

  it("RUNNING -> CHECKING is valid", () => {
    expect(validateTransition("RUNNING", "CHECKING")).toBe(true);
  });

  it("RUNNING -> ERROR is valid (timeout path)", () => {
    expect(validateTransition("RUNNING", "ERROR")).toBe(true);
  });

  it("CHECKING -> COMPLETE is valid", () => {
    expect(validateTransition("CHECKING", "COMPLETE")).toBe(true);
  });

  it("CHECKING -> PAUSED_FOR_REVIEW is valid", () => {
    expect(validateTransition("CHECKING", "PAUSED_FOR_REVIEW")).toBe(true);
  });

  it("CHECKING -> ERROR is valid", () => {
    expect(validateTransition("CHECKING", "ERROR")).toBe(true);
  });

  it("PAUSED_FOR_REVIEW -> COMPLETE is valid (approve)", () => {
    expect(validateTransition("PAUSED_FOR_REVIEW", "COMPLETE")).toBe(true);
  });

  it("PAUSED_FOR_REVIEW -> RUNNING is valid (rerun)", () => {
    expect(validateTransition("PAUSED_FOR_REVIEW", "RUNNING")).toBe(true);
  });

  it("PAUSED_FOR_REVIEW -> SKIPPED is valid (skip)", () => {
    expect(validateTransition("PAUSED_FOR_REVIEW", "SKIPPED")).toBe(true);
  });

  it("ERROR -> RUNNING is valid (rerun)", () => {
    expect(validateTransition("ERROR", "RUNNING")).toBe(true);
  });

  it("COMPLETE -> RUNNING is valid (rerun from complete)", () => {
    expect(validateTransition("COMPLETE", "RUNNING")).toBe(true);
  });

  // Invalid transitions
  it("PENDING -> COMPLETE is invalid", () => {
    expect(validateTransition("PENDING", "COMPLETE")).toBe(false);
  });

  it("SKIPPED -> RUNNING is invalid (terminal)", () => {
    expect(validateTransition("SKIPPED", "RUNNING")).toBe(false);
  });

  it("COMPLETE -> ERROR is invalid", () => {
    expect(validateTransition("COMPLETE", "ERROR")).toBe(false);
  });

  it("ERROR -> COMPLETE is invalid (must rerun, not jump to complete)", () => {
    expect(validateTransition("ERROR", "COMPLETE")).toBe(false);
  });

  it("PENDING -> CHECKING is invalid (must go through RUNNING)", () => {
    expect(validateTransition("PENDING", "CHECKING")).toBe(false);
  });
});

describe("transitionNode", () => {
  it("atomically updates DB with state precondition (findOneAndUpdate)", async () => {
    const fakeUpdated = { runId: "run-1", nodes: [{ id: "n-1", state: "RUNNING" }] };
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeUpdated) });

    await transitionNode("run-1", "n-1", "PENDING", "RUNNING", { startedAt: new Date() });

    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { runId: "run-1", "nodes.id": "n-1", "nodes.state": "PENDING" },
      expect.objectContaining({
        $set: expect.objectContaining({ "nodes.$.state": "RUNNING" }),
      }),
      { new: true },
    );
  });

  it("emits Socket.IO event after successful DB update", async () => {
    const fakeUpdated = { runId: "run-1", nodes: [{ id: "n-1", state: "RUNNING" }] };
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeUpdated) });

    const startedAt = new Date("2026-03-23T10:00:00Z");
    await transitionNode("run-1", "n-1", "PENDING", "RUNNING", { startedAt });

    expect(mockEmitNodeState).toHaveBeenCalledWith("run-1", "n-1", "RUNNING", { startedAt });
  });

  it("passes metadata fields (errorMessage, finishedAt) to DB update", async () => {
    const fakeUpdated = { runId: "run-1", nodes: [{ id: "n-1", state: "ERROR" }] };
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeUpdated) });

    const finishedAt = new Date("2026-03-23T10:05:00Z");
    await transitionNode("run-1", "n-1", "CHECKING", "ERROR", {
      errorMessage: "Process exited with code 1",
      finishedAt,
    });

    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { runId: "run-1", "nodes.id": "n-1", "nodes.state": "CHECKING" },
      expect.objectContaining({
        $set: expect.objectContaining({
          "nodes.$.state": "ERROR",
          "nodes.$.log.errorMessage": "Process exited with code 1",
          "nodes.$.log.finishedAt": finishedAt,
        }),
      }),
      { new: true },
    );
  });

  it("rejects invalid state transition with Error", async () => {
    await expect(
      transitionNode("run-1", "n-1", "PENDING", "COMPLETE"),
    ).rejects.toThrow("Invalid state transition: PENDING -> COMPLETE");
  });

  it("throws on state conflict (findOneAndUpdate returns null)", async () => {
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });

    await expect(
      transitionNode("run-1", "n-1", "PENDING", "RUNNING"),
    ).rejects.toThrow("State transition conflict");
  });

  it("does not emit Socket.IO event when DB update fails", async () => {
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });

    await expect(transitionNode("run-1", "n-1", "PENDING", "RUNNING")).rejects.toThrow();

    expect(mockEmitNodeState).not.toHaveBeenCalled();
  });

  it("returns the updated Run document", async () => {
    const fakeUpdated = { runId: "run-1", nodes: [{ id: "n-1", state: "RUNNING" }] };
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeUpdated) });

    const result = await transitionNode("run-1", "n-1", "PENDING", "RUNNING");

    expect(result).toEqual(fakeUpdated);
  });

  it("works without metadata (optional parameter)", async () => {
    const fakeUpdated = { runId: "run-1", nodes: [{ id: "n-1", state: "RUNNING" }] };
    mockFindOneAndUpdate.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeUpdated) });

    await transitionNode("run-1", "n-1", "PENDING", "RUNNING");

    expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
      { runId: "run-1", "nodes.id": "n-1", "nodes.state": "PENDING" },
      expect.objectContaining({
        $set: expect.objectContaining({ "nodes.$.state": "RUNNING" }),
      }),
      { new: true },
    );
  });
});
