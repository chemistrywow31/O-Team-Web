import { Cron } from "croner";
import type { Schedule, CreateScheduleInput, UpdateScheduleInput } from "@o-team/shared";
import { ScheduleModel } from "../models/schedule.model.js";
import { WorkflowModel } from "../models/workflow.model.js";
import { RunService } from "./run-service.js";
import { ServiceError } from "../utils/service-error.js";
import { logger } from "../logger.js";
import { workflowRunner } from "../runner/workflow-runner.js";

/**
 * Validate a cron expression by attempting to construct a Cron instance in
 * paused mode and asking it for the next fire time. croner throws on bad
 * syntax — we surface that as a ServiceError so the REST layer returns 400.
 */
function assertValidCron(cronExpression: string, timezone?: string): void {
  try {
    const c = new Cron(cronExpression, {
      timezone: timezone || undefined,
      paused: true,
    });
    const next = c.nextRun();
    c.stop();
    if (!next) {
      throw new Error("Cron expression has no future fire time");
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ServiceError("INVALID_CRON", `Invalid cron expression: ${msg}`, 400);
  }
}

/**
 * Singleton scheduler. Loads enabled schedules on boot and keeps one croner
 * job per schedule in memory. Changes (create/update/delete/enable-toggle) are
 * reflected into the job map immediately so there's no drift between DB and
 * active timers.
 */
class ScheduleServiceImpl {
  private jobs: Map<string, Cron> = new Map();
  private started = false;

  /** Register cron jobs for all enabled schedules. Safe to call once at boot. */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    const enabled = await ScheduleModel.find({ enabled: true }).lean().exec();
    for (const s of enabled) {
      this.registerJob(s as unknown as Schedule);
    }
    logger.info("ScheduleService started", { count: enabled.length });
  }

  /** Stop all jobs — used on graceful shutdown. */
  stop(): void {
    for (const [id, job] of this.jobs) {
      job.stop();
      logger.debug("Stopped schedule job", { id });
    }
    this.jobs.clear();
    this.started = false;
  }

  /** Register (or replace) the croner job for a given schedule. */
  private registerJob(schedule: Schedule): void {
    // Tear down any existing job for this id first — handles re-register.
    const existing = this.jobs.get(String(schedule._id));
    if (existing) existing.stop();

    const job = new Cron(
      schedule.cronExpression,
      {
        timezone: schedule.timezone || undefined,
        name: `schedule:${schedule._id}`,
        protect: true, // skip overlap if prior fire is still running
      },
      () => {
        void this.fire(String(schedule._id)).catch((err) => {
          logger.error("Schedule fire failed", {
            scheduleId: String(schedule._id),
            error: err instanceof Error ? err.message : String(err),
          });
        });
      },
    );

    this.jobs.set(String(schedule._id), job);

    // Persist nextRunAt for UI display (best-effort).
    const next = job.nextRun();
    void ScheduleModel.updateOne(
      { _id: schedule._id },
      { $set: { nextRunAt: next ?? null } },
    ).exec();

    logger.info("Registered schedule job", {
      id: String(schedule._id),
      cron: schedule.cronExpression,
      timezone: schedule.timezone || null,
      nextRun: next,
    });
  }

  /** Drop the croner job for this id, if any. */
  private unregisterJob(id: string): void {
    const job = this.jobs.get(id);
    if (!job) return;
    job.stop();
    this.jobs.delete(id);
    logger.info("Unregistered schedule job", { id });
  }

  /**
   * Fire handler: re-reads the schedule (so disable/edit races are safe),
   * starts a fresh run via RunService, and updates bookkeeping fields.
   */
  private async fire(id: string): Promise<void> {
    const schedule = await ScheduleModel.findById(id).lean().exec();
    if (!schedule) {
      logger.warn("Schedule fire: row missing, unregistering", { id });
      this.unregisterJob(id);
      return;
    }
    if (!schedule.enabled) {
      logger.debug("Schedule fire ignored — disabled", { id });
      return;
    }

    logger.info("Schedule firing", { id, name: schedule.name, workflowId: schedule.workflowId });

    const run = await RunService.createRun(
      schedule.workflowId,
      schedule.mode ?? "full-auto",
      `schedule-${schedule.name}-${new Date().toISOString().slice(0, 10)}`,
      undefined,
      undefined,
      schedule.initialInput ?? "",
    );

    void workflowRunner.start(run.runId).catch((err: unknown) => {
      logger.error("Scheduled run start failed", {
        scheduleId: id,
        runId: run.runId,
        error: err instanceof Error ? err.message : String(err),
      });
    });

    const job = this.jobs.get(id);
    const nextRunAt = job?.nextRun() ?? null;
    await ScheduleModel.updateOne(
      { _id: id },
      { $set: { lastRunAt: new Date(), lastRunId: run.runId, nextRunAt } },
    ).exec();
  }

  /** List all schedules (newest first). */
  async list(): Promise<Schedule[]> {
    return ScheduleModel.find().sort({ createdAt: -1 }).lean().exec() as unknown as Schedule[];
  }

  /** Create a schedule and register its job if enabled. */
  async create(input: CreateScheduleInput): Promise<Schedule> {
    if (!input.workflowId || typeof input.workflowId !== "string") {
      throw new ServiceError("VALIDATION_ERROR", "workflowId is required", 400);
    }
    if (!input.name?.trim()) {
      throw new ServiceError("VALIDATION_ERROR", "name is required", 400);
    }
    if (!input.cronExpression?.trim()) {
      throw new ServiceError("VALIDATION_ERROR", "cronExpression is required", 400);
    }
    assertValidCron(input.cronExpression, input.timezone);

    const workflow = await WorkflowModel.findById(input.workflowId).lean().exec();
    if (!workflow) {
      throw new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 400);
    }

    const doc = await ScheduleModel.create({
      workflowId: input.workflowId,
      name: input.name.trim(),
      cronExpression: input.cronExpression.trim(),
      timezone: input.timezone?.trim() || "",
      mode: input.mode ?? "full-auto",
      initialInput: input.initialInput ?? "",
      enabled: input.enabled ?? true,
    });
    const schedule = doc.toObject() as unknown as Schedule;

    if (schedule.enabled) {
      this.registerJob(schedule);
    }
    return schedule;
  }

  /** Patch a schedule. Re-registers its job when timing / enabled state changes. */
  async update(id: string, patch: UpdateScheduleInput): Promise<Schedule> {
    const existing = await ScheduleModel.findById(id).exec();
    if (!existing) throw new ServiceError("SCHEDULE_NOT_FOUND", "Schedule not found", 404);

    if (patch.cronExpression !== undefined) {
      assertValidCron(patch.cronExpression, patch.timezone ?? existing.timezone);
    } else if (patch.timezone !== undefined) {
      // Timezone change also needs validation against the existing cron expr.
      assertValidCron(existing.cronExpression, patch.timezone);
    }

    if (patch.name !== undefined) existing.name = patch.name.trim();
    if (patch.cronExpression !== undefined) existing.cronExpression = patch.cronExpression.trim();
    if (patch.timezone !== undefined) existing.timezone = patch.timezone.trim();
    if (patch.mode !== undefined) existing.mode = patch.mode;
    if (patch.initialInput !== undefined) existing.initialInput = patch.initialInput;
    if (patch.enabled !== undefined) existing.enabled = patch.enabled;

    await existing.save();
    const schedule = existing.toObject() as unknown as Schedule;

    // Re-wire the job to match the new state.
    this.unregisterJob(String(schedule._id));
    if (schedule.enabled) this.registerJob(schedule);

    return schedule;
  }

  /** Delete a schedule and unregister its job. */
  async delete(id: string): Promise<void> {
    const deleted = await ScheduleModel.findByIdAndDelete(id).lean().exec();
    if (!deleted) throw new ServiceError("SCHEDULE_NOT_FOUND", "Schedule not found", 404);
    this.unregisterJob(id);
  }

  /** Fire a schedule immediately (outside its cron cadence). */
  async runNow(id: string): Promise<{ runId: string }> {
    const schedule = await ScheduleModel.findById(id).lean().exec();
    if (!schedule) throw new ServiceError("SCHEDULE_NOT_FOUND", "Schedule not found", 404);

    const run = await RunService.createRun(
      schedule.workflowId,
      schedule.mode ?? "full-auto",
      `schedule-${schedule.name}-manual-${new Date().toISOString().slice(0, 10)}`,
      undefined,
      undefined,
      schedule.initialInput ?? "",
    );

    void workflowRunner.start(run.runId).catch((err: unknown) => {
      logger.error("Manual schedule run failed", {
        scheduleId: id,
        runId: run.runId,
        error: err instanceof Error ? err.message : String(err),
      });
    });

    await ScheduleModel.updateOne(
      { _id: id },
      { $set: { lastRunAt: new Date(), lastRunId: run.runId } },
    ).exec();

    return { runId: run.runId };
  }

  /**
   * Disable every schedule bound to the given workflow. Called from the
   * workflow-delete path so we don't leave orphan jobs chasing a removed
   * workflow id.
   */
  async disableForWorkflow(workflowId: string): Promise<void> {
    const affected = await ScheduleModel.find({ workflowId, enabled: true }).lean().exec();
    if (affected.length === 0) return;
    await ScheduleModel.updateMany(
      { workflowId, enabled: true },
      { $set: { enabled: false, nextRunAt: null } },
    ).exec();
    for (const s of affected) {
      this.unregisterJob(String(s._id));
    }
    logger.info("Disabled schedules for deleted workflow", { workflowId, count: affected.length });
  }
}

export const ScheduleService = new ScheduleServiceImpl();
