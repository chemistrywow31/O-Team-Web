/**
 * A cron-triggered workflow run. Each Schedule binds a saved workflow to a
 * cron expression, an optional timezone, and an ad-hoc initialInput that will
 * be prepended to the first node's prompt on every fire.
 */
export interface Schedule {
  _id: string;
  /** Mongo ObjectId of the workflow this schedule runs. */
  workflowId: string;
  /** Human-readable name surfaced in the Schedules page UI. */
  name: string;
  /**
   * Five-field cron expression (croner-compatible, seconds not supported).
   * Example: `"0 9 * * 1-5"` = 09:00 on weekdays.
   */
  cronExpression: string;
  /**
   * IANA timezone name (e.g. `"Asia/Taipei"`). Empty string = use the server
   * process timezone.
   */
  timezone?: string;
  /** Execution mode to start the run in. Defaults to "full-auto". */
  mode: "full-auto" | "step-by-step";
  /**
   * Optional ad-hoc prompt prepended to the first node on each fire — lets the
   * user say "every day at 9am, ask the team to summarise yesterday's metrics"
   * without editing the workflow itself.
   */
  initialInput?: string;
  /** When false, the schedule is persisted but its cron job is not registered. */
  enabled: boolean;
  /** Most recent fire time (set by the scheduler after dispatch). */
  lastRunAt?: Date | null;
  /** runId of the most recent fire. */
  lastRunId?: string | null;
  /** Convenience mirror of the next fire time, recomputed each run. */
  nextRunAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Payload for POST /schedules. */
export interface CreateScheduleInput {
  workflowId: string;
  name: string;
  cronExpression: string;
  timezone?: string;
  mode?: "full-auto" | "step-by-step";
  initialInput?: string;
  enabled?: boolean;
}

/** Payload for PATCH /schedules/:id. All fields optional. */
export type UpdateScheduleInput = Partial<
  Pick<
    Schedule,
    "name" | "cronExpression" | "timezone" | "mode" | "initialInput" | "enabled"
  >
>;
