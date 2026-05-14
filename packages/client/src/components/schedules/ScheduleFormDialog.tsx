import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Schedule, Workflow } from "@o-team/shared";
import { useScheduleStore } from "../../stores/scheduleStore";
import "./ScheduleFormDialog.css";

/**
 * Presets surfaced above the cron text input. `""` is the "custom" sentinel
 * so the user can edit freely without matching any preset.
 */
const CRON_PRESETS: { labelKey: string; cron: string }[] = [
  { labelKey: "schedules.presetEveryHour", cron: "0 * * * *" },
  { labelKey: "schedules.presetEveryDay9am", cron: "0 9 * * *" },
  { labelKey: "schedules.presetWeekdays9am", cron: "0 9 * * 1-5" },
  { labelKey: "schedules.presetEveryMonday10am", cron: "0 10 * * 1" },
  { labelKey: "schedules.presetFirstOfMonth", cron: "0 0 1 * *" },
];

export interface ScheduleFormDialogProps {
  /** When null → create mode. When set → edit this schedule. */
  initial: Schedule | null;
  workflows: Workflow[];
  onClose: () => void;
}

export function ScheduleFormDialog({
  initial,
  workflows,
  onClose,
}: ScheduleFormDialogProps): JSX.Element {
  const { t } = useTranslation();
  const createSchedule = useScheduleStore((s) => s.createSchedule);
  const updateSchedule = useScheduleStore((s) => s.updateSchedule);

  const [name, setName] = useState(initial?.name ?? "");
  const [workflowId, setWorkflowId] = useState(
    initial?.workflowId ?? (workflows[0]?._id ?? ""),
  );
  const [cronExpression, setCronExpression] = useState(initial?.cronExpression ?? "0 9 * * *");
  const [timezone, setTimezone] = useState(initial?.timezone ?? "");
  const [mode, setMode] = useState<"full-auto" | "step-by-step">(initial?.mode ?? "full-auto");
  const [initialInput, setInitialInput] = useState(initial?.initialInput ?? "");
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Escape closes the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const matchedPresetCron = useMemo(() => {
    return CRON_PRESETS.find((p) => p.cron === cronExpression)?.cron ?? "";
  }, [cronExpression]);

  const canSubmit =
    name.trim().length > 0 && workflowId.length > 0 && cronExpression.trim().length > 0 && !submitting;

  const handleSubmit = async (): Promise<void> => {
    if (!canSubmit) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (initial) {
        await updateSchedule(initial._id, {
          name: name.trim(),
          cronExpression: cronExpression.trim(),
          timezone: timezone.trim(),
          mode,
          initialInput,
          enabled,
        });
      } else {
        await createSchedule({
          workflowId,
          name: name.trim(),
          cronExpression: cronExpression.trim(),
          timezone: timezone.trim() || undefined,
          mode,
          initialInput: initialInput || undefined,
          enabled,
        });
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("schedules.saveFailed");
      setErrorMsg(msg);
      setSubmitting(false);
    }
  };

  return (
    <div className="schedule-dialog-backdrop" onClick={onClose}>
      <div
        className="schedule-dialog"
        onClick={(e) => e.stopPropagation()}
        data-testid="schedule-form-dialog"
      >
        <div className="schedule-dialog__header">
          <h2 className="schedule-dialog__title">
            {initial ? t("schedules.editTitle") : t("schedules.newTitle")}
          </h2>
          <button
            className="schedule-dialog__close"
            onClick={onClose}
            type="button"
            aria-label={t("common.close")}
          >
            {"\u00D7"}
          </button>
        </div>

        <div className="schedule-dialog__body">
          <label className="schedule-dialog__label">
            {t("schedules.fieldName")}
            <input
              className="schedule-dialog__input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("schedules.namePlaceholder")}
              data-testid="schedule-name-input"
            />
          </label>

          <label className="schedule-dialog__label">
            {t("schedules.fieldWorkflow")}
            <select
              className="schedule-dialog__input"
              value={workflowId}
              onChange={(e) => setWorkflowId(e.target.value)}
              disabled={!!initial}
              data-testid="schedule-workflow-select"
            >
              {workflows.length === 0 && (
                <option value="">{t("schedules.noWorkflows")}</option>
              )}
              {workflows.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>

          <label className="schedule-dialog__label">
            {t("schedules.fieldPresets")}
            <div className="schedule-dialog__presets">
              {CRON_PRESETS.map((p) => (
                <button
                  key={p.cron}
                  type="button"
                  className={`schedule-dialog__preset${
                    matchedPresetCron === p.cron ? " schedule-dialog__preset--active" : ""
                  }`}
                  onClick={() => setCronExpression(p.cron)}
                >
                  {t(p.labelKey)}
                </button>
              ))}
            </div>
          </label>

          <label className="schedule-dialog__label">
            {t("schedules.fieldCron")}
            <input
              className="schedule-dialog__input schedule-dialog__input--mono"
              value={cronExpression}
              onChange={(e) => setCronExpression(e.target.value)}
              placeholder="0 9 * * *"
              data-testid="schedule-cron-input"
            />
            <span className="schedule-dialog__hint">{t("schedules.cronHint")}</span>
          </label>

          <label className="schedule-dialog__label">
            {t("schedules.fieldTimezone")}
            <input
              className="schedule-dialog__input"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Taipei"
              data-testid="schedule-timezone-input"
            />
            <span className="schedule-dialog__hint">{t("schedules.timezoneHint")}</span>
          </label>

          <label className="schedule-dialog__label">
            {t("schedules.fieldMode")}
            <div className="schedule-dialog__mode-row">
              <button
                type="button"
                className={`schedule-dialog__mode-btn${
                  mode === "full-auto" ? " schedule-dialog__mode-btn--active" : ""
                }`}
                onClick={() => setMode("full-auto")}
              >
                {t("canvas.fullAuto")}
              </button>
              <button
                type="button"
                className={`schedule-dialog__mode-btn${
                  mode === "step-by-step" ? " schedule-dialog__mode-btn--active" : ""
                }`}
                onClick={() => setMode("step-by-step")}
              >
                {t("canvas.stepByStep")}
              </button>
            </div>
          </label>

          <label className="schedule-dialog__label">
            {t("schedules.fieldInitialInput")}
            <textarea
              className="schedule-dialog__input schedule-dialog__input--textarea"
              value={initialInput}
              onChange={(e) => setInitialInput(e.target.value)}
              rows={3}
              placeholder={t("schedules.initialInputPlaceholder")}
              data-testid="schedule-initial-input"
            />
          </label>

          <label className="schedule-dialog__checkbox">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              data-testid="schedule-enabled-checkbox"
            />
            {t("schedules.fieldEnabled")}
          </label>

          {errorMsg && <div className="schedule-dialog__error">{errorMsg}</div>}
        </div>

        <div className="schedule-dialog__footer">
          <button
            className="schedule-dialog__btn schedule-dialog__btn--secondary"
            onClick={onClose}
            type="button"
          >
            {t("common.cancel")}
          </button>
          <button
            className="schedule-dialog__btn schedule-dialog__btn--primary"
            onClick={() => void handleSubmit()}
            type="button"
            disabled={!canSubmit}
            data-testid="schedule-submit-btn"
          >
            {submitting
              ? t("common.loading")
              : initial
                ? t("common.save")
                : t("schedules.create")}
          </button>
        </div>
      </div>
    </div>
  );
}
