import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { NodeState, NodeErrorKind } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { fetchNodePrompt } from "../../lib/runs-api";
import { PromptViewer } from "./PromptViewer";
import "./NodeActions.css";

/** Props for NodeActions component. */
export interface NodeActionsProps {
  runId: string;
  nodeId: string;
  nodeState: NodeState;
  isLastNode?: boolean;
  onResumeFromHere?: () => void;
  /** Populated when nodeState === "ERROR"; used to render a tailored banner. */
  errorKind?: NodeErrorKind;
  errorMessage?: string;
}

/**
 * NodeActions renders context-sensitive action buttons for a node.
 *
 * - Approve: visible when nodeState is PAUSED_FOR_REVIEW
 * - Edit Output: visible when nodeState is PAUSED_FOR_REVIEW
 * - Skip: visible when nodeState is PAUSED_FOR_REVIEW
 * - Rerun: visible when nodeState is ERROR, COMPLETE, or PAUSED_FOR_REVIEW
 * - View Prompt: visible for non-PENDING, non-SKIPPED states
 * - Renders null when no actions are applicable
 */
export function NodeActions({
  runId,
  nodeId,
  nodeState,
  isLastNode = false,
  onResumeFromHere,
  errorKind,
  errorMessage,
}: NodeActionsProps): JSX.Element | null {
  const { t } = useTranslation();
  const [loading, setLoading] = useState<"approve" | "rerun" | "skip" | null>(null);
  const [promptContent, setPromptContent] = useState<string | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptLoading, setPromptLoading] = useState(false);

  const showApprove = nodeState === "PAUSED_FOR_REVIEW";
  const showSkip = nodeState === "PAUSED_FOR_REVIEW";
  const showRerun =
    nodeState === "ERROR" || nodeState === "COMPLETE" || nodeState === "PAUSED_FOR_REVIEW";
  const showViewPrompt = nodeState !== "PENDING" && nodeState !== "SKIPPED";
  const showResume = onResumeFromHere && (nodeState === "COMPLETE" || nodeState === "ERROR");
  const isContextOverflow = nodeState === "ERROR" && errorKind === "CONTEXT_OVERFLOW";
  const showErrorBanner = nodeState === "ERROR" && (errorKind || errorMessage);

  if (
    !showApprove &&
    !showRerun &&
    !showViewPrompt &&
    !showSkip &&
    !showResume &&
    !showErrorBanner
  )
    return null;

  const handleApprove = async (): Promise<void> => {
    setLoading("approve");
    try {
      await useRunStore.getState().approveNode(runId, nodeId);
    } finally {
      setLoading(null);
    }
  };

  const handleRerun = async (): Promise<void> => {
    setLoading("rerun");
    try {
      await useRunStore.getState().rerunNode(runId, nodeId);
    } finally {
      setLoading(null);
    }
  };

  const handleViewPrompt = async (): Promise<void> => {
    setPromptLoading(true);
    setPromptOpen(true);
    try {
      const content = await fetchNodePrompt(runId, nodeId);
      setPromptContent(content);
    } catch {
      setPromptContent(null);
    } finally {
      setPromptLoading(false);
    }
  };

  const handleSkip = async (): Promise<void> => {
    const confirmed = window.confirm(t("execution.skipConfirm"));
    if (!confirmed) return;
    setLoading("skip");
    try {
      await useRunStore.getState().skipNode(runId, nodeId);
    } finally {
      setLoading(null);
    }
  };

  const approveLabel = loading === "approve"
    ? t("execution.approving")
    : isLastNode
      ? t("execution.complete")
      : t("execution.approve");

  const showPauseHint = nodeState === "PAUSED_FOR_REVIEW";

  return (
    <>
      {showErrorBanner && (
        <div
          className={`node-actions__error-banner${isContextOverflow ? " node-actions__error-banner--overflow" : ""}`}
          role="status"
          data-testid="node-error-banner"
          data-error-kind={errorKind ?? "GENERIC"}
        >
          <div className="node-actions__error-title">
            {isContextOverflow
              ? t("execution.errorContextOverflowTitle")
              : t("execution.errorGenericTitle")}
          </div>
          <div className="node-actions__error-body">
            {isContextOverflow
              ? t("execution.errorContextOverflowBody")
              : errorMessage || t("execution.errorGenericBody")}
          </div>
        </div>
      )}
      {showPauseHint && (
        <div
          className="node-actions__pause-hint"
          role="status"
          data-testid="node-actions-pause-hint"
        >
          <span className="node-actions__pause-hint-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 16 16">
              <path
                d="M5 3v10M11 3v10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="node-actions__pause-hint-text">
            <strong className="node-actions__pause-hint-title">
              {t("execution.pauseHintTitle")}
            </strong>
            <span className="node-actions__pause-hint-body">
              {t("execution.pauseHintBody")}
            </span>
          </span>
        </div>
      )}
      <div className="node-actions" data-testid="node-actions">
        {showApprove && (
          <button
            className="node-actions__btn node-actions__btn--approve"
            onClick={handleApprove}
            disabled={loading !== null}
            type="button"
            title={t("execution.approveHintLong")}
          >
            <span className="node-actions__btn-label">{approveLabel}</span>
            <span className="node-actions__btn-sub">
              {t("execution.approveHint")}
            </span>
          </button>
        )}
        {showSkip && (
          <button
            className="node-actions__btn node-actions__btn--skip"
            onClick={handleSkip}
            disabled={loading !== null}
            type="button"
            data-testid="skip-btn"
            title={t("execution.skipHintLong")}
          >
            <span className="node-actions__btn-label">
              {loading === "skip" ? t("execution.skipping") : t("execution.skip")}
            </span>
            <span className="node-actions__btn-sub">
              {t("execution.skipHint")}
            </span>
          </button>
        )}
        {showRerun && (
          <button
            className="node-actions__btn node-actions__btn--rerun"
            onClick={handleRerun}
            disabled={loading !== null}
            type="button"
            title={t("execution.rerunHintLong")}
          >
            <span className="node-actions__btn-label">
              {loading === "rerun" ? t("execution.rerunning") : t("execution.rerun")}
            </span>
            <span className="node-actions__btn-sub">
              {t("execution.rerunHint")}
            </span>
          </button>
        )}
        {showViewPrompt && (
          <button
            className="node-actions__btn node-actions__btn--view-prompt"
            onClick={handleViewPrompt}
            disabled={loading !== null}
            type="button"
            data-testid="view-prompt-btn"
            title={t("execution.viewPromptHintLong")}
          >
            <span className="node-actions__btn-label">{t("execution.viewPrompt")}</span>
            <span className="node-actions__btn-sub">
              {t("execution.viewPromptHint")}
            </span>
          </button>
        )}
        {showResume && (
          <button
            className={`node-actions__btn node-actions__btn--resume${isContextOverflow ? " node-actions__btn--primary" : ""}`}
            onClick={onResumeFromHere}
            disabled={loading !== null}
            type="button"
            data-testid="resume-from-here-btn"
            title={t("execution.resumeHintLong")}
          >
            <span className="node-actions__btn-label">{t("runs.resumeFromHere")}</span>
            <span className="node-actions__btn-sub">
              {t("execution.resumeHint")}
            </span>
          </button>
        )}
      </div>
      {promptOpen && (
        <PromptViewer
          content={promptContent}
          loading={promptLoading}
          onClose={() => { setPromptOpen(false); setPromptContent(null); }}
        />
      )}
    </>
  );
}
