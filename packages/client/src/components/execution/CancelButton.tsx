import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { RunState } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import "./CancelButton.css";

/** Props for CancelButton component. */
export interface CancelButtonProps {
  runId: string;
  runState: RunState;
}

/**
 * CancelButton renders a cancel control for an actively running run.
 *
 * - Visible only when runState is RUNNING (something to interrupt)
 * - Hidden for PAUSED runs: the user acts via per-node Rerun/Skip;
 *   if they want to abandon entirely, they delete the run from history.
 *   This avoids the confusing "cancel a job that already stopped" UX.
 * - Shows ConfirmDialog before calling cancel API.
 */
export function CancelButton({
  runId,
  runState,
}: CancelButtonProps): JSX.Element | null {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  if (runState !== "RUNNING") return null;

  const handleCancelConfirmed = async (): Promise<void> => {
    setShowConfirm(false);
    setLoading(true);
    try {
      await useRunStore.getState().cancelRun(runId);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        className={`cancel-button ${loading ? "cancel-button--loading" : ""}`}
        onClick={() => setShowConfirm(true)}
        disabled={loading}
        type="button"
        data-testid="cancel-button"
      >
        {loading ? t("execution.cancelling") : t("execution.cancelRun")}
      </button>
      <ConfirmDialog
        open={showConfirm}
        title={t("execution.cancelRun")}
        message={t("execution.cancelConfirm")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        variant="default"
        onConfirm={() => void handleCancelConfirmed()}
        onCancel={() => setShowConfirm(false)}
      />
    </>
  );
}
