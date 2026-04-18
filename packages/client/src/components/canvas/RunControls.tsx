import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../../stores/runStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import type { ExecutionMode } from "../../lib/runs-api";
import "./RunControls.css";

/**
 * RunControls renders execution mode toggle (Full-Auto / Step-by-Step)
 * and a Run button wired to runStore.startRun.
 *
 * Disabled when no workflow is loaded, workflow has unsaved changes,
 * or a run is already active.
 */
export function RunControls(): JSX.Element {
  const { t } = useTranslation();
  const currentWorkflow = useWorkflowStore((s) => s.currentWorkflow);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const isLoading = useRunStore((s) => s.isLoading);
  const startRun = useRunStore((s) => s.startRun);

  const [selectedMode, setSelectedMode] = useState<ExecutionMode>("step-by-step");
  const [taskName, setTaskName] = useState<string>("");
  const [showModeInfo, setShowModeInfo] = useState<boolean>(false);

  const canRun = !!currentWorkflow && !isDirty && !isLoading;

  const handleRun = (): void => {
    if (!currentWorkflow) return;
    void startRun(currentWorkflow._id, selectedMode, taskName || undefined);
  };

  return (
    <div className="run-controls" data-testid="run-controls">
      <div className="run-controls__mode-section">
        <div className="run-controls__mode-row">
          <div className="run-controls__mode-toggle">
            <button
              className={`run-controls__mode-btn ${selectedMode === "full-auto" ? "run-controls__mode-btn--active" : ""}`}
              onClick={() => setSelectedMode("full-auto")}
              data-testid="mode-full-auto"
              type="button"
            >
              {t("canvas.fullAuto")}
            </button>
            <button
              className={`run-controls__mode-btn ${selectedMode === "step-by-step" ? "run-controls__mode-btn--active" : ""}`}
              onClick={() => setSelectedMode("step-by-step")}
              data-testid="mode-step-by-step"
              type="button"
            >
              {t("canvas.stepByStep")}
            </button>
          </div>
          <button
            className={`run-controls__info-btn ${showModeInfo ? "run-controls__info-btn--active" : ""}`}
            onClick={() => setShowModeInfo((v) => !v)}
            data-testid="mode-info-btn"
            type="button"
            aria-label="Mode information"
            aria-expanded={showModeInfo}
          >
            &#x2139;
          </button>
        </div>
        {showModeInfo && (
          <div className="run-controls__mode-info" data-testid="mode-info-panel">
            <p className="run-controls__mode-info-item">
              <span className="run-controls__mode-info-label">{t("canvas.fullAuto")}:</span>{" "}
              {t("canvas.modeInfoFullAuto")}
            </p>
            <p className="run-controls__mode-info-item">
              <span className="run-controls__mode-info-label">{t("canvas.stepByStep")}:</span>{" "}
              {t("canvas.modeInfoStepByStep")}
            </p>
          </div>
        )}
      </div>
      <div className="run-controls__task-name-section">
        <input
          type="text"
          className="run-controls__task-name"
          value={taskName}
          onChange={(e) => setTaskName(e.target.value)}
          placeholder={t("canvas.taskNamePlaceholder")}
          data-testid="task-name-input"
          disabled={!canRun && !isDirty}
        />
        <p className="run-controls__task-name-helper">{t("canvas.taskNameHelper")}</p>
      </div>
      <button
        className="run-controls__run-btn"
        onClick={handleRun}
        disabled={!canRun}
        data-testid="run-btn"
        type="button"
      >
        {isLoading ? t("canvas.starting") : t("canvas.run")}
      </button>
    </div>
  );
}
