import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Schedule, Workflow } from "@o-team/shared";
import { useScheduleStore } from "../stores/scheduleStore";
import { fetchWorkflows } from "../lib/workflows-api";
import { ScheduleFormDialog } from "../components/schedules/ScheduleFormDialog";
import "./SchedulesPage.css";

/** Compact date/time renderer for last-/next-run columns. */
function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

export function SchedulesPage(): JSX.Element {
  const { t } = useTranslation();
  const schedules = useScheduleStore((s) => s.schedules);
  const isLoading = useScheduleStore((s) => s.isLoading);
  const error = useScheduleStore((s) => s.error);
  const fetchSchedules = useScheduleStore((s) => s.fetchSchedules);
  const updateSchedule = useScheduleStore((s) => s.updateSchedule);
  const deleteSchedule = useScheduleStore((s) => s.deleteSchedule);
  const runNow = useScheduleStore((s) => s.runNow);

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);

  useEffect(() => {
    void fetchSchedules();
    void fetchWorkflows(false).then(setWorkflows).catch(() => setWorkflows([]));
  }, [fetchSchedules]);

  const workflowNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of workflows) map.set(w._id, w.name);
    return map;
  }, [workflows]);

  const handleToggleEnabled = async (s: Schedule): Promise<void> => {
    try {
      await updateSchedule(s._id, { enabled: !s.enabled });
    } catch {
      // Error already captured into store; surfaced below.
    }
  };

  const handleDelete = async (s: Schedule): Promise<void> => {
    if (!window.confirm(t("schedules.confirmDelete", { name: s.name }))) return;
    try {
      await deleteSchedule(s._id);
    } catch {
      // noop — error surfaced below
    }
  };

  const handleRunNow = async (s: Schedule): Promise<void> => {
    try {
      await runNow(s._id);
    } catch {
      // noop — error surfaced below
    }
  };

  const openCreate = (): void => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (s: Schedule): void => {
    setEditing(s);
    setDialogOpen(true);
  };

  return (
    <div className="schedules-page">
      <header className="schedules-page__header">
        <h1 className="schedules-page__title">{t("schedules.title")}</h1>
        <button
          className="schedules-page__new-btn"
          onClick={openCreate}
          type="button"
          data-testid="schedule-new-btn"
        >
          {t("schedules.new")}
        </button>
      </header>

      {error && <div className="schedules-page__error">{error}</div>}

      {isLoading && schedules.length === 0 ? (
        <div className="schedules-page__empty">{t("common.loading")}</div>
      ) : schedules.length === 0 ? (
        <div className="schedules-page__empty">{t("schedules.empty")}</div>
      ) : (
        <table className="schedules-page__table" data-testid="schedules-table">
          <thead>
            <tr>
              <th>{t("schedules.colName")}</th>
              <th>{t("schedules.colWorkflow")}</th>
              <th>{t("schedules.colCron")}</th>
              <th>{t("schedules.colNext")}</th>
              <th>{t("schedules.colLast")}</th>
              <th>{t("schedules.colEnabled")}</th>
              <th>{t("schedules.colActions")}</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr
                key={s._id}
                className={s.enabled ? "" : "schedules-page__row--disabled"}
                data-testid={`schedule-row-${s._id}`}
              >
                <td>
                  <button
                    className="schedules-page__name-link"
                    onClick={() => openEdit(s)}
                    type="button"
                  >
                    {s.name}
                  </button>
                </td>
                <td title={s.workflowId}>
                  {workflowNameById.get(s.workflowId) ?? (
                    <span className="schedules-page__missing">
                      {t("schedules.workflowMissing")}
                    </span>
                  )}
                </td>
                <td className="schedules-page__mono">
                  {s.cronExpression}
                  {s.timezone ? ` @ ${s.timezone}` : ""}
                </td>
                <td>{formatDateTime(s.nextRunAt)}</td>
                <td>{formatDateTime(s.lastRunAt)}</td>
                <td>
                  <label className="schedules-page__toggle">
                    <input
                      type="checkbox"
                      checked={s.enabled}
                      onChange={() => void handleToggleEnabled(s)}
                      data-testid={`schedule-toggle-${s._id}`}
                    />
                    <span>{s.enabled ? t("schedules.enabled") : t("schedules.disabled")}</span>
                  </label>
                </td>
                <td className="schedules-page__actions">
                  <button
                    className="schedules-page__action-btn"
                    onClick={() => void handleRunNow(s)}
                    type="button"
                    data-testid={`schedule-run-now-${s._id}`}
                  >
                    {t("schedules.runNow")}
                  </button>
                  <button
                    className="schedules-page__action-btn schedules-page__action-btn--danger"
                    onClick={() => void handleDelete(s)}
                    type="button"
                    data-testid={`schedule-delete-${s._id}`}
                  >
                    {t("common.delete")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {dialogOpen && (
        <ScheduleFormDialog
          initial={editing}
          workflows={workflows}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </div>
  );
}
