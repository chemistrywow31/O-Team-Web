import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../../stores/runStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import type { ExecutionMode } from "../../lib/runs-api";
import { isPromptNode } from "./PromptNode";
import "./RunSetupPanel.css";

/**
 * RunSetupPanel — pre-run configuration inside the right panel's Run tab.
 *
 * Streamlined version of the legacy RunControls:
 *   - Mode toggle (Full-Auto / Step-by-Step) with inline help
 *   - Optional task name
 *   - Optional initial prompt
 *   - Run button (acts on the saved workflow)
 */
export function RunSetupPanel(): JSX.Element {
  const { t } = useTranslation();
  const currentWorkflow = useWorkflowStore((s) => s.currentWorkflow);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const nodes = useWorkflowStore((s) => s.nodes);
  const runIsLoading = useRunStore((s) => s.isLoading);
  const activeRun = useRunStore((s) => s.activeRun);
  const startRun = useRunStore((s) => s.startRun);

  const [mode, setMode] = useState<ExecutionMode>("step-by-step");
  const [taskName, setTaskName] = useState("");
  const [initialInput, setInitialInput] = useState("");

  const hasNodes = nodes.length > 0;

  // Validation: any prompt-kind node with an empty prompt blocks the run.
  // Team nodes can run without a saved prompt — they fall back to their
  // entry-skill + initial input — but prompt nodes have nothing else to say.
  const emptyPromptNodes = useMemo(
    () =>
      nodes.filter(
        (n) => isPromptNode(n) && !(n.config.prompt ?? "").trim(),
      ),
    [nodes],
  );
  const hasEmptyPromptNodes = emptyPromptNodes.length > 0;

  const isExecuting = activeRun !== null;
  const canRun =
    !!currentWorkflow &&
    !isDirty &&
    !runIsLoading &&
    !isExecuting &&
    hasNodes &&
    !hasEmptyPromptNodes;

  const handleRun = (): void => {
    if (!currentWorkflow) return;
    void startRun(
      currentWorkflow._id,
      mode,
      taskName || undefined,
      initialInput.trim() || undefined,
    );
  };

  const blockReason = isExecuting
    ? t("workflow.runBlockExecuting")
    : !currentWorkflow
      ? t("workflow.runBlockNoWorkflow")
      : !hasNodes
        ? t("workflow.runBlockNoNodes")
        : isDirty
          ? t("workflow.runBlockDirty")
          : hasEmptyPromptNodes
            ? t("workflow.runBlockEmptyPrompt", {
                labels: emptyPromptNodes.map((n) => n.label || t("workflow.promptNodeDefaultLabel")).join(", "),
              })
            : null;

  return (
    <div className="run-setup" data-testid="run-setup-panel">
      <div className="run-setup__body">
        <section className="run-setup__section">
          <h3 className="run-setup__title">{t("workflow.modeTitle")}</h3>

          <div className="run-setup__mode">
            <ModeOption
              active={mode === "full-auto"}
              onClick={() => setMode("full-auto")}
              title={t("canvas.fullAuto")}
              desc={t("canvas.modeInfoFullAuto")}
              testid="mode-full-auto"
              accent="magenta"
              icon={
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <polygon points="3,3 7,8 3,13" />
                  <polygon points="8,3 13,8 8,13" />
                </svg>
              }
            />
            <ModeOption
              active={mode === "step-by-step"}
              onClick={() => setMode("step-by-step")}
              title={t("canvas.stepByStep")}
              desc={t("canvas.modeInfoStepByStep")}
              testid="mode-step-by-step"
              accent="acid"
              icon={
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <line x1="3" y1="8" x2="13" y2="8" />
                  <polyline points="9,4 13,8 9,12" />
                </svg>
              }
            />
          </div>
        </section>

        <section className="run-setup__section">
          <label className="run-setup__field">
            <span className="run-setup__label">{t("canvas.taskName")}</span>
            <input
              type="text"
              className="run-setup__input"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              placeholder={t("canvas.taskNamePlaceholder")}
              data-testid="task-name-input"
            />
            <span className="run-setup__helper">{t("canvas.taskNameHelper")}</span>
          </label>

          <label className="run-setup__field">
            <span className="run-setup__label">{t("canvas.initialInputLabel")}</span>
            <textarea
              className="run-setup__textarea"
              value={initialInput}
              onChange={(e) => setInitialInput(e.target.value)}
              placeholder={t("canvas.initialInputPlaceholder")}
              rows={4}
              data-testid="initial-input"
            />
            <span className="run-setup__helper">{t("canvas.initialInputHelper")}</span>
          </label>
        </section>
      </div>

      <div className="run-setup__footer">
        {blockReason && (
          <div className="run-setup__block">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <line x1="8" y1="4" x2="8" y2="9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="8" cy="12" r="0.8" />
            </svg>
            {blockReason}
          </div>
        )}
        <button
          className="run-setup__run-btn"
          onClick={handleRun}
          disabled={!canRun}
          type="button"
          data-testid="run-btn"
        >
          {runIsLoading || isExecuting ? (
            <span className="run-setup__run-spinner" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <polygon points="4,3 13,8 4,13" />
            </svg>
          )}
          {isExecuting
            ? t("workflow.running")
            : runIsLoading
              ? t("canvas.starting")
              : t("canvas.run")}
        </button>
      </div>
    </div>
  );
}

function ModeOption({
  active,
  onClick,
  title,
  desc,
  testid,
  icon,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  desc: string;
  testid: string;
  icon: React.ReactNode;
  accent: "acid" | "magenta";
}): JSX.Element {
  return (
    <button
      className={`run-setup__mode-btn${active ? ` run-setup__mode-btn--active run-setup__mode-btn--${accent}` : ""}`}
      onClick={onClick}
      type="button"
      data-testid={testid}
    >
      <span className="run-setup__mode-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="run-setup__mode-title">{title}</span>
      <span className="run-setup__mode-desc">{desc}</span>
    </button>
  );
}
