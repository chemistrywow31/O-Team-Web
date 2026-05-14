import type { Schedule, CreateScheduleInput, UpdateScheduleInput } from "@o-team/shared";
import { apiGet, apiPost, apiPatch, apiDelete } from "./api-client";

interface ListResponse {
  schedules: Schedule[];
}

interface SingleResponse {
  schedule: Schedule;
}

interface RunNowResponse {
  runId: string;
}

/** GET /schedules — all schedules, newest first. */
export async function fetchSchedules(): Promise<Schedule[]> {
  const res = await apiGet<ListResponse>("/schedules");
  return res.schedules;
}

/** POST /schedules — create. */
export async function createSchedule(input: CreateScheduleInput): Promise<Schedule> {
  const res = await apiPost<SingleResponse>("/schedules", input);
  return res.schedule;
}

/** PATCH /schedules/:id — partial update. */
export async function updateSchedule(
  id: string,
  patch: UpdateScheduleInput,
): Promise<Schedule> {
  const res = await apiPatch<SingleResponse>(`/schedules/${id}`, patch);
  return res.schedule;
}

/** DELETE /schedules/:id. */
export async function deleteSchedule(id: string): Promise<void> {
  await apiDelete(`/schedules/${id}`);
}

/** POST /schedules/:id/run-now — fire immediately. */
export async function runScheduleNow(id: string): Promise<RunNowResponse> {
  return apiPost<RunNowResponse>(`/schedules/${id}/run-now`, {});
}
