import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before imports
vi.mock("../models/run.model.js", () => ({
  RunModel: {
    find: vi.fn(),
    updateOne: vi.fn(),
  },
}));

vi.mock("../socket/run-events.js", () => ({
  emitNodeState: vi.fn(),
  emitRunState: vi.fn(),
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
import { emitNodeState, emitRunState } from "../socket/run-events.js";
import { logger } from "../logger.js";
import { recoverRuns } from "../runner/recover-runs.js";

const mockFind = RunModel.find as ReturnType<typeof vi.fn>;
const mockUpdateOne = RunModel.updateOne as ReturnType<typeof vi.fn>;
const mockEmitNodeState = emitNodeState as ReturnType<typeof vi.fn>;
const mockEmitRunState = emitRunState as ReturnType<typeof vi.fn>;
const mockLoggerInfo = logger.info as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("recoverRuns", () => {
  it("completes without modifying any documents when no active runs exist", async () => {
    mockFind.mockReturnValue({ exec: vi.fn().mockResolvedValue([]) });

    const result = await recoverRuns();

    expect(result).toEqual({ recovered: 0 });
    expect(mockUpdateOne).not.toHaveBeenCalled();
    expect(mockEmitNodeState).not.toHaveBeenCalled();
    expect(mockEmitRunState).not.toHaveBeenCalled();
    expect(mockLoggerInfo).toHaveBeenCalledWith(
      "Run recovery complete",
      expect.objectContaining({ recoveredRuns: 0, totalScanned: 0 }),
    );
  });

  it("marks RUNNING node as ERROR with message and sets run state to PAUSED", async () => {
    const fakeRun = {
      runId: "run-1",
      state: "RUNNING",
      nodes: [
        { id: "n-1", state: "RUNNING", log: { rawLogPath: "/tmp/n1.raw.log" } },
        { id: "n-2", state: "PENDING", log: { rawLogPath: "" } },
      ],
    };
    mockFind.mockReturnValue({ exec: vi.fn().mockResolvedValue([fakeRun]) });
    mockUpdateOne.mockReturnValue({ exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }) });

    const result = await recoverRuns();

    expect(result).toEqual({ recovered: 1 });

    // Node n-1 should be updated to ERROR
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "run-1", "nodes.id": "n-1" },
      {
        $set: {
          "nodes.$.state": "ERROR",
          "nodes.$.log.errorMessage": "Server restarted during execution",
        },
      },
    );

    // Run state should be set to PAUSED
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "run-1" },
      { $set: { state: "PAUSED" } },
    );

    // Socket events emitted
    expect(mockEmitNodeState).toHaveBeenCalledWith("run-1", "n-1", "ERROR", {
      errorMessage: "Server restarted during execution",
    });
    expect(mockEmitRunState).toHaveBeenCalledWith("run-1", "PAUSED", {});
  });

  it("keeps PAUSED_FOR_REVIEW node unchanged and re-emits state event (no RUNNING nodes)", async () => {
    const fakeRun = {
      runId: "run-2",
      state: "PAUSED",
      nodes: [
        { id: "n-1", state: "COMPLETE", log: { rawLogPath: "/tmp/n1.raw.log" } },
        {
          id: "n-2",
          state: "PAUSED_FOR_REVIEW",
          log: { rawLogPath: "/tmp/n2.raw.log" },
        },
      ],
    };
    mockFind.mockReturnValue({ exec: vi.fn().mockResolvedValue([fakeRun]) });

    const result = await recoverRuns();

    expect(result).toEqual({ recovered: 0 });

    // No DB updates -- PAUSED_FOR_REVIEW stays as is
    expect(mockUpdateOne).not.toHaveBeenCalled();

    // Re-emit PAUSED_FOR_REVIEW state for reconnecting clients
    expect(mockEmitNodeState).toHaveBeenCalledWith("run-2", "n-2", "PAUSED_FOR_REVIEW");
  });

  it("marks only RUNNING node as ERROR, keeps PAUSED_FOR_REVIEW unchanged, sets run to PAUSED", async () => {
    const fakeRun = {
      runId: "run-3",
      state: "RUNNING",
      nodes: [
        { id: "n-1", state: "COMPLETE", log: { rawLogPath: "/tmp/n1.raw.log" } },
        { id: "n-2", state: "RUNNING", log: { rawLogPath: "/tmp/n2.raw.log" } },
        {
          id: "n-3",
          state: "PAUSED_FOR_REVIEW",
          log: { rawLogPath: "/tmp/n3.raw.log" },
        },
      ],
    };
    mockFind.mockReturnValue({ exec: vi.fn().mockResolvedValue([fakeRun]) });
    mockUpdateOne.mockReturnValue({ exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }) });

    const result = await recoverRuns();

    expect(result).toEqual({ recovered: 1 });

    // Node n-2 updated to ERROR
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "run-3", "nodes.id": "n-2" },
      {
        $set: {
          "nodes.$.state": "ERROR",
          "nodes.$.log.errorMessage": "Server restarted during execution",
        },
      },
    );

    // Run state set to PAUSED
    expect(mockUpdateOne).toHaveBeenCalledWith(
      { runId: "run-3" },
      { $set: { state: "PAUSED" } },
    );

    // PAUSED_FOR_REVIEW re-emitted
    expect(mockEmitNodeState).toHaveBeenCalledWith("run-3", "n-3", "PAUSED_FOR_REVIEW");

    // RUNNING node emit ERROR
    expect(mockEmitNodeState).toHaveBeenCalledWith("run-3", "n-2", "ERROR", {
      errorMessage: "Server restarted during execution",
    });

    // Run state emit
    expect(mockEmitRunState).toHaveBeenCalledWith("run-3", "PAUSED", {});
  });

  it("keeps PAUSED run with ERROR node unchanged (no RUNNING nodes)", async () => {
    const fakeRun = {
      runId: "run-4",
      state: "PAUSED",
      nodes: [
        { id: "n-1", state: "COMPLETE", log: { rawLogPath: "/tmp/n1.raw.log" } },
        { id: "n-2", state: "ERROR", log: { rawLogPath: "/tmp/n2.raw.log" } },
        { id: "n-3", state: "PENDING", log: { rawLogPath: "" } },
      ],
    };
    mockFind.mockReturnValue({ exec: vi.fn().mockResolvedValue([fakeRun]) });

    const result = await recoverRuns();

    expect(result).toEqual({ recovered: 0 });

    // No DB updates -- ERROR nodes are not modified
    expect(mockUpdateOne).not.toHaveBeenCalled();

    // No node state emissions (ERROR and COMPLETE are not re-emitted, PENDING is skipped)
    expect(mockEmitNodeState).not.toHaveBeenCalled();
    expect(mockEmitRunState).not.toHaveBeenCalled();
  });

  it("logs recovery summary via winston info level", async () => {
    const fakeRun = {
      runId: "run-5",
      state: "RUNNING",
      nodes: [
        { id: "n-1", state: "RUNNING", log: { rawLogPath: "/tmp/n1.raw.log" } },
      ],
    };
    mockFind.mockReturnValue({ exec: vi.fn().mockResolvedValue([fakeRun]) });
    mockUpdateOne.mockReturnValue({ exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }) });

    await recoverRuns();

    // Per-node transition log
    expect(mockLoggerInfo).toHaveBeenCalledWith(
      "Recovering node: RUNNING -> ERROR",
      expect.objectContaining({ runId: "run-5", nodeId: "n-1" }),
    );

    // Summary log
    expect(mockLoggerInfo).toHaveBeenCalledWith(
      "Run recovery complete",
      expect.objectContaining({ recoveredRuns: 1, totalScanned: 1 }),
    );
  });
});
