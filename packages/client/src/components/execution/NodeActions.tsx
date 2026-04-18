import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { NodeState } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { fetchNodePrompt, fetchNodeOutput, updateNodeOutput } from "../../lib/runs-api";
import { PromptViewer } from "./PromptViewer";
import { OutputEditor } from "./OutputEditor";
import "./NodeActions.css";

/** Props for NodeActions component. */
export interface NodeActionsProps {
  runId: string;
  nodeId: string;
  nodeState: NodeState;
  isLastNode?: boolean;
  onResumeFromHere?: () => void;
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
}: NodeActionsProps): JSX.Element | null {
  const { t } = useTranslation();
  const [loading, setLoading] = useState<"approve" | "rerun" | "skip" | null>(null);
  const [promptContent, setPromptContent] = useState<string | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptLoading, setPromptLoading] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorContent, setEditorContent] = useState<string | null>(null);
  const [editorLoading, setEditorLoading] = useState(false);

  const showApprove = nodeState === "PAUSED_FOR_REVIEW";
  const showEditOutput = nodeState === "PAUSED_FOR_REVIEW";
  const showSkip = nodeState === "PAUSED_FOR_REVIEW";
  const showRerun =
    nodeState === "ERROR" || nodeState === "COMPLETE" || nodeState === "PAUSED_FOR_REVIEW";
  const showViewPrompt = nodeState !== "PENDING" && nodeState !== "SKIPPED";
  const showResume = onResumeFromHere && (nodeState === "COMPLETE" || nodeState === "ERROR");

  if (!showApprove && !showRerun && !showViewPrompt && !showEditOutput && !showSkip && !showResume) return null;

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

  const handleEditOutput = async (): Promise<void> => {
    setEditorLoading(true);
    setEditorOpen(true);
    try {
      const content = await fetchNodeOutput(runId, nodeId);
      setEditorContent(content);
    } catch {
      setEditorContent(null);
    } finally {
      setEditorLoading(false);
    }
  };

  const handleSaveOutput = async (content: string): Promise<void> => {
    await updateNodeOutput(runId, nodeId, content);
  };

  const handleSaveAndApprove = async (content: string): Promise<void> => {
    await updateNodeOutput(runId, nodeId, content);
    await useRunStore.getState().approveNode(runId, nodeId);
    setEditorOpen(false);
    setEditorContent(null);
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

  return (
    <>
      <div className="node-actions" data-testid="node-actions">
        {showApprove && (
          <button
            className="node-actions__btn node-actions__btn--approve"
            onClick={handleApprove}
            disabled={loading !== null}
            type="button"
          >
            {approveLabel}
          </button>
        )}
        {showEditOutput && (
          <button
            className="node-actions__btn node-actions__btn--edit-output"
            onClick={handleEditOutput}
            disabled={loading !== null}
            type="button"
            data-testid="edit-output-btn"
          >
            {t("execution.editOutput")}
          </button>
        )}
        {showSkip && (
          <button
            className="node-actions__btn node-actions__btn--skip"
            onClick={handleSkip}
            disabled={loading !== null}
            type="button"
            data-testid="skip-btn"
          >
            {loading === "skip" ? t("execution.skipping") : t("execution.skip")}
          </button>
        )}
        {showRerun && (
          <button
            className="node-actions__btn node-actions__btn--rerun"
            onClick={handleRerun}
            disabled={loading !== null}
            type="button"
          >
            {loading === "rerun" ? t("execution.rerunning") : t("execution.rerun")}
          </button>
        )}
        {showViewPrompt && (
          <button
            className="node-actions__btn node-actions__btn--view-prompt"
            onClick={handleViewPrompt}
            disabled={loading !== null}
            type="button"
            data-testid="view-prompt-btn"
          >
            {t("execution.viewPrompt")}
          </button>
        )}
        {showResume && (
          <button
            className="node-actions__btn node-actions__btn--resume"
            onClick={onResumeFromHere}
            disabled={loading !== null}
            type="button"
            data-testid="resume-from-here-btn"
          >
            {t("runs.resumeFromHere")}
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
      {editorOpen && (
        <OutputEditor
          content={editorContent}
          loading={editorLoading}
          onSave={handleSaveOutput}
          onSaveAndApprove={handleSaveAndApprove}
          onClose={() => { setEditorOpen(false); setEditorContent(null); }}
        />
      )}
    </>
  );
}
