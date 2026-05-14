import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Schedule, Workflow } from "@o-team/shared";
import { useScheduleStore } from "../../stores/scheduleStore";
import { useUIStore } from "../../stores/uiStore";
import { fetchWorkflows } from "../../lib/workflows-api";
import { ScheduleFormDialog } from "../schedules/ScheduleFormDialog";
import "./SchedulesList.css";

function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

/**
 * SchedulesList — cron-based scheduled workflows as cards with inline toggle.
 * Replaces the legacy SchedulesPage table.
 */
export function SchedulesList(): JSX.Element {
  const { t } = useTranslation();
  const schedules = useScheduleStore((s) => s.schedules);
  const isLoading = useScheduleStore((s) => s.isLoading);
  const fetchSchedules = useScheduleStore((s) => s.fetchSchedules);
  const updateSchedule = useScheduleStore((s) => s.updateSchedule);
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule);
  const runNow = useScheduleStore((s) => s.runNow);

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);

  useEffect(() => {
    void fetchSchedules();
    void fetchWorkflows(false)
      .then(setWorkflows)
      .catch(() => setWorkflows([]));
  }, [fetchSchedules]);

  const workflowNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of workflows) map.set(w._id, w.name);
    return map;
  }, [workflows]);

  const handleToggleEnabled = async (s: Schedule): Promise<void> => {
    try {
      await updateSchedule(s._id, { enabled: !s.enabled });
      useUIStore.getState().addToast({
        type: "success",
        message: s.enabled ? t("activity.scheduleDisabled") : t("activity.scheduleEnabled"),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("schedules.saveFailed");
      useUIStore.getState().addToast({ type: "error", message });
    }
  };

  const handleDelete = async (s: Schedule): Promise<void> => {
    if (!window.confirm(t("schedules.confirmDelete", { name: s.name }))) return;
    try {
      await deleteSchedule(s._id);
    } catch {
      /* surfaced by store */
    }
  };

  const handleRunNow = async (s: Schedule): Promise<void> => {
    try {
      await runNow(s._id);
      useUIStore.getState().addToast({
        type: "success",
        message: t("activity.scheduleRanNow", { name: s.name }),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("schedules.saveFailed");
      useUIStore.getState().addToast({ type: "error", message });
    }
  };

  const handleEdit = (s: Schedule): void => {
    setEditing(s);
    setDialogOpen(true);
  };

  const handleNew = (): void => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <div className="schedules-list" data-testid="schedules-list">
      <div className="schedules-list__head">
        <button
          type="button"
          className="schedules-list__new-btn"
          onClick={handleNew}
          disabled={workflows.length === 0}
          title={workflows.length === 0 ? t("schedules.noWorkflows") : undefined}
          data-testid="schedule-new-btn"
        >
          <span className="schedules-list__plus" aria-hidden="true">+</span>
          {t("schedules.new")}
        </button>
      </div>

      {isLoading && schedules.length === 0 ? (
        <div className="schedules-list__loading">
          {[1, 2].map((i) => (
            <div key={i} className="schedules-list__skeleton" />
          ))}
        </div>
      ) : schedules.length === 0 ? (
        <div className="activity-empty" data-testid="schedules-empty">
          <div className="activity-empty__icon" aria-hidden="true">⌁</div>
          <p className="activity-empty__title">{t("activity.schedulesEmptyTitle")}</p>
          <p className="activity-empty__sub">{t("schedules.empty")}</p>
          {workflows.length > 0 && (
            <button
              type="button"
              className="activity-empty__cta"
              onClick={handleNew}
            >
              {t("schedules.new")}
            </button>
          )}
        </div>
      ) : (
        <ul className="schedules-list__grid">
          {schedules.map((s) => (
            <ScheduleCard
              key={s._id}
              schedule={s}
              workflowName={workflowNameById.get(s.workflowId)}
              onToggle={() => void handleToggleEnabled(s)}
              onRunNow={() => void handleRunNow(s)}
              onEdit={() => handleEdit(s)}
              onDelete={() => void handleDelete(s)}
            />
          ))}
        </ul>
      )}

      {dialogOpen && (
        <ScheduleFormDialog
          workflows={workflows}
          initial={editing}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

interface ScheduleCardProps {
  schedule: Schedule;
  workflowName: string | undefined;
  onToggle: () => void;
  onRunNow: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ScheduleCard({
  schedule,
  workflowName,
  onToggle,
  onRunNow,
  onEdit,
  onDelete,
}: ScheduleCardProps): JSX.Element {
  const { t } = useTranslation();
  const hasMissingWorkflow = !workflowName;
  return (
    <li
      className={`schedule-card${schedule.enabled ? " schedule-card--on" : " schedule-card--off"}`}
      data-testid={`schedule-${schedule._id}`}
    >
      <div className="schedule-card__top">
        <div className="schedule-card__identity">
          <div className="schedule-card__name">{schedule.name}</div>
          <div className="schedule-card__workflow">
            {workflowName || (
              <span className="schedule-card__missing">{t("schedules.workflowMissing")}</span>
            )}
          </div>
        </div>
        <label className="schedule-card__toggle" title={t("activity.scheduleToggleHint")}>
          <input
            type="checkbox"
            checked={schedule.enabled}
            onChange={onToggle}
            data-testid={`schedule-toggle-${schedule._id}`}
          />
          <span className="schedule-card__toggle-track" />
        </label>
      </div>

      <div className="schedule-card__cron">
        <span className="schedule-card__cron-expr">{schedule.cronExpression}</span>
        {schedule.timezone && (
          <span className="schedule-card__tz">· {schedule.timezone}</span>
        )}
      </div>

      <div className="schedule-card__meta">
        <div>
          <span className="schedule-card__meta-label">{t("schedules.colNext")}</span>
          <span className="schedule-card__meta-value">{formatDateTime(schedule.nextRunAt)}</span>
        </div>
        <div>
          <span className="schedule-card__meta-label">{t("schedules.colLast")}</span>
          <span className="schedule-card__meta-value">{formatDateTime(schedule.lastRunAt)}</span>
        </div>
      </div>

      <div className="schedule-card__actions">
        <button
          type="button"
          className="schedule-card__btn schedule-card__btn--primary"
          onClick={onRunNow}
          disabled={hasMissingWorkflow}
        >
          {t("schedules.runNow")}
        </button>
        <button
          type="button"
          className="schedule-card__btn"
          onClick={onEdit}
        >
          {t("common.save")}…
        </button>
        <button
          type="button"
          className="schedule-card__btn schedule-card__btn--danger"
          onClick={onDelete}
        >
          {t("common.delete")}
        </button>
      </div>
    </li>
  );
}
