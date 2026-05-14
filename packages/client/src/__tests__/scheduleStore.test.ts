import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Schedule } from "@o-team/shared";

// vi.mock is hoisted above the imports, so the factory must define its own
// mocks and we grab them afterwards via vi.mocked(...).
vi.mock("../lib/schedules-api", () => ({
  fetchSchedules: vi.fn(),
  createSchedule: vi.fn(),
  updateSchedule: vi.fn(),
  deleteSchedule: vi.fn(),
  runScheduleNow: vi.fn(),
}));

import * as schedulesApi from "../lib/schedules-api";
import { useScheduleStore } from "../stores/scheduleStore";

const mockApi = vi.mocked(schedulesApi);

const base: Schedule = {
  _id: "s1",
  workflowId: "w1",
  name: "morning brief",
  cronExpression: "0 9 * * 1-5",
  timezone: "Asia/Taipei",
  mode: "full-auto",
  initialInput: "",
  enabled: true,
  lastRunAt: null,
  lastRunId: null,
  nextRunAt: null,
  createdAt: new Date("2026-04-01"),
  updatedAt: new Date("2026-04-01"),
};

beforeEach(() => {
  vi.clearAllMocks();
  useScheduleStore.setState({ schedules: [], isLoading: false, error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("scheduleStore", () => {
  it("fetchSchedules populates state", async () => {
    mockApi.fetchSchedules.mockResolvedValueOnce([base]);
    await useScheduleStore.getState().fetchSchedules();
    expect(useScheduleStore.getState().schedules).toEqual([base]);
    expect(useScheduleStore.getState().isLoading).toBe(false);
  });

  it("fetchSchedules records the error message on failure", async () => {
    mockApi.fetchSchedules.mockRejectedValueOnce(new Error("boom"));
    await useScheduleStore.getState().fetchSchedules();
    expect(useScheduleStore.getState().error).toBe("boom");
    expect(useScheduleStore.getState().schedules).toEqual([]);
  });

  it("createSchedule prepends the new schedule to the list", async () => {
    useScheduleStore.setState({ schedules: [base] });
    const added: Schedule = { ...base, _id: "s2", name: "evening brief" };
    mockApi.createSchedule.mockResolvedValueOnce(added);

    const result = await useScheduleStore.getState().createSchedule({
      workflowId: "w1",
      name: "evening brief",
      cronExpression: "0 18 * * *",
    });

    expect(result).toEqual(added);
    expect(useScheduleStore.getState().schedules.map((s) => s._id)).toEqual(["s2", "s1"]);
  });

  it("updateSchedule replaces the matching row", async () => {
    useScheduleStore.setState({ schedules: [base] });
    const updated: Schedule = { ...base, enabled: false };
    mockApi.updateSchedule.mockResolvedValueOnce(updated);

    const result = await useScheduleStore.getState().updateSchedule(base._id, { enabled: false });
    expect(result).toEqual(updated);
    expect(useScheduleStore.getState().schedules[0].enabled).toBe(false);
  });

  it("deleteSchedule removes the row", async () => {
    useScheduleStore.setState({ schedules: [base] });
    mockApi.deleteSchedule.mockResolvedValueOnce(undefined);
    await useScheduleStore.getState().deleteSchedule(base._id);
    expect(useScheduleStore.getState().schedules).toEqual([]);
  });

  it("runNow triggers the API call and refreshes the list", async () => {
    useScheduleStore.setState({ schedules: [base] });
    mockApi.runScheduleNow.mockResolvedValueOnce({ runId: "run-abc" });
    mockApi.fetchSchedules.mockResolvedValueOnce([{ ...base, lastRunId: "run-abc" }]);

    const runId = await useScheduleStore.getState().runNow(base._id);
    expect(runId).toBe("run-abc");
    expect(mockApi.runScheduleNow).toHaveBeenCalledWith(base._id);
    // fetchSchedules is dispatched fire-and-forget — await a microtask
    await Promise.resolve();
    await Promise.resolve();
    expect(mockApi.fetchSchedules).toHaveBeenCalled();
  });
});
