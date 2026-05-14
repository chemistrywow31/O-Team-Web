import { useState, useEffect, useRef } from "react";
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
  const activeRun = useRunStore((s) => s.activeRun);
  const startRun = useRunStore((s) => s.startRun);

  const [selectedMode, setSelectedMode] = useState<ExecutionMode>("step-by-step");
  const [taskName, setTaskName] = useState<string>("");
  const [showModeInfo, setShowModeInfo] = useState<boolean>(false);
  const [initialInput, setInitialInput] = useState<string>("");
  const [showInitialInput, setShowInitialInput] = useState<boolean>(false);

  const infoPanelRef = useRef<HTMLDivElement | null>(null);
  const infoButtonRef = useRef<HTMLButtonElement | null>(null);

  // Close the info panel on Escape and on mousedown outside the panel.
  // Clicks on the ℹ️ button itself are ignored so it keeps its own toggle
  // behavior without double-firing (open then immediately re-close).
  useEffect(() => {
    if (!showModeInfo) return;

    const handleKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setShowModeInfo(false);
    };
    const handleMouseDown = (e: MouseEvent): void => {
      const target = e.target as Node | null;
      if (!target) return;
      if (infoPanelRef.current?.contains(target)) return;
      if (infoButtonRef.current?.contains(target)) return;
      setShowModeInfo(false);
    };

    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [showModeInfo]);

  const canRun = !!currentWorkflow && !isDirty && !isLoading && !activeRun;

  const handleRun = (): void => {
    if (!currentWorkflow) return;
    void startRun(
      currentWorkflow._id,
      selectedMode,
      taskName || undefined,
      initialInput.trim() || undefined,
    );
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
            ref={infoButtonRef}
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
          <div
            ref={infoPanelRef}
            className="run-controls__mode-info"
            data-testid="mode-info-panel"
            role="dialog"
            aria-label={t("canvas.modeInfoAriaLabel")}
          >
            <button
              className="run-controls__mode-info-close"
              onClick={() => setShowModeInfo(false)}
              type="button"
              aria-label={t("common.close")}
              data-testid="mode-info-close-btn"
            >
              {"\u2715"}
            </button>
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
      <div className="run-controls__initial-input-section">
        <button
          type="button"
          className="run-controls__initial-input-toggle"
          onClick={() => setShowInitialInput((v) => !v)}
          aria-expanded={showInitialInput}
          data-testid="initial-input-toggle"
        >
          {showInitialInput ? "\u25BC" : "\u25B6"}{" "}
          {t("canvas.initialInputLabel")}
          {!showInitialInput && initialInput.trim() && (
            <span className="run-controls__initial-input-dot" aria-hidden="true" />
          )}
        </button>
        {showInitialInput && (
          <textarea
            className="run-controls__initial-input"
            value={initialInput}
            onChange={(e) => setInitialInput(e.target.value)}
            placeholder={t("canvas.initialInputPlaceholder")}
            data-testid="initial-input"
            rows={4}
            disabled={!canRun && !isDirty}
          />
        )}
        {showInitialInput && (
          <p className="run-controls__task-name-helper">{t("canvas.initialInputHelper")}</p>
        )}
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
