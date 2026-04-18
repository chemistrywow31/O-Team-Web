import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Stats } from "fs";

// Mock dependencies before imports
vi.mock("../models/run.model.js", () => ({
  RunModel: {
    findOne: vi.fn(),
  },
}));

vi.mock("fs/promises", () => ({
  stat: vi.fn(),
}));

vi.mock("../logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { stat } from "fs/promises";
import { RunModel } from "../models/run.model.js";
import { handleRunRoomJoin } from "../socket/catchup-handler.js";

const mockFindOne = RunModel.findOne as ReturnType<typeof vi.fn>;
const mockStat = stat as ReturnType<typeof vi.fn>;

function createMockSocket(): { emit: ReturnType<typeof vi.fn> } {
  return { emit: vi.fn() };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("handleRunRoomJoin", () => {
  it("emits catchup:required for non-PENDING nodes with log files", async () => {
    const fakeRun = {
      runId: "run-1",
      nodes: [
        { id: "n-1", state: "COMPLETE", log: { rawLogPath: "/tmp/run-1/n1.raw.log" } },
        { id: "n-2", state: "RUNNING", log: { rawLogPath: "/tmp/run-1/n2.raw.log" } },
        { id: "n-3", state: "PENDING", log: { rawLogPath: "" } },
      ],
    };
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });
    mockStat
      .mockResolvedValueOnce({ size: 2048 } as Stats)
      .mockResolvedValueOnce({ size: 512 } as Stats);

    const socket = createMockSocket();
    await handleRunRoomJoin(socket as never, "run-1");

    expect(socket.emit).toHaveBeenCalledWith("catchup:required", {
      nodeId: "n-1",
      logOffset: 2048,
    });
    expect(socket.emit).toHaveBeenCalledWith("catchup:required", {
      nodeId: "n-2",
      logOffset: 512,
    });
    // PENDING node (n-3) should NOT trigger catchup
    expect(socket.emit).toHaveBeenCalledTimes(2);
  });

  it("emits no catchup:required when all nodes are PENDING", async () => {
    const fakeRun = {
      runId: "run-2",
      nodes: [
        { id: "n-1", state: "PENDING", log: { rawLogPath: "" } },
        { id: "n-2", state: "PENDING", log: { rawLogPath: "" } },
      ],
    };
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });

    const socket = createMockSocket();
    await handleRunRoomJoin(socket as never, "run-2");

    expect(socket.emit).not.toHaveBeenCalled();
  });

  it("returns silently when run is not found (stale room join)", async () => {
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });

    const socket = createMockSocket();
    await handleRunRoomJoin(socket as never, "nonexistent-run");

    expect(socket.emit).not.toHaveBeenCalled();
  });

  it("emits logOffset 0 when log file does not exist (ENOENT)", async () => {
    const fakeRun = {
      runId: "run-3",
      nodes: [
        { id: "n-1", state: "ERROR", log: { rawLogPath: "/tmp/run-3/n1.raw.log" } },
      ],
    };
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });

    const enoentError = new Error("ENOENT") as NodeJS.ErrnoException;
    enoentError.code = "ENOENT";
    mockStat.mockRejectedValueOnce(enoentError);

    const socket = createMockSocket();
    await handleRunRoomJoin(socket as never, "run-3");

    expect(socket.emit).toHaveBeenCalledWith("catchup:required", {
      nodeId: "n-1",
      logOffset: 0,
    });
  });

  it("emits catchup:required only for COMPLETE and ERROR nodes, not PENDING", async () => {
    const fakeRun = {
      runId: "run-4",
      nodes: [
        { id: "n-1", state: "COMPLETE", log: { rawLogPath: "/tmp/run-4/n1.raw.log" } },
        { id: "n-2", state: "ERROR", log: { rawLogPath: "/tmp/run-4/n2.raw.log" } },
        { id: "n-3", state: "PENDING", log: { rawLogPath: "" } },
      ],
    };
    mockFindOne.mockReturnValue({ exec: vi.fn().mockResolvedValue(fakeRun) });
    mockStat
      .mockResolvedValueOnce({ size: 1024 } as Stats)
      .mockResolvedValueOnce({ size: 256 } as Stats);

    const socket = createMockSocket();
    await handleRunRoomJoin(socket as never, "run-4");

    expect(socket.emit).toHaveBeenCalledTimes(2);
    expect(socket.emit).toHaveBeenCalledWith("catchup:required", {
      nodeId: "n-1",
      logOffset: 1024,
    });
    expect(socket.emit).toHaveBeenCalledWith("catchup:required", {
      nodeId: "n-2",
      logOffset: 256,
    });
  });
});
