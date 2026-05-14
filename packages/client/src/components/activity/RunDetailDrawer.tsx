import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RunDetailPanel } from "../runs/RunDetailPanel";
import "./RunDetailDrawer.css";

interface RunDetailDrawerProps {
  runId: string | null;
  onClose: () => void;
}

/**
 * RunDetailDrawer — right-edge slide-out drawer hosting RunDetailPanel.
 *
 * Opens whenever `runId` is non-null. Stays mounted during run switch so
 * the URL drives open/close without re-render churn when the user clicks
 * from row to row. Supports a "maximize" mode that expands the panel to
 * the full viewport width — useful for reading long handoffs / outputs.
 */
export function RunDetailDrawer({ runId, onClose }: RunDetailDrawerProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isMaximized, setIsMaximized] = useState(false);

  // Close on Escape (collapse from maximized first, then close)
  useEffect(() => {
    if (!runId) return;
    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        if (isMaximized) {
          setIsMaximized(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [runId, onClose, isMaximized]);

  // Lock body scroll while drawer is open
  useEffect(() => {
    if (!runId) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [runId]);

  // Reset maximize state when the drawer closes
  useEffect(() => {
    if (!runId) setIsMaximized(false);
  }, [runId]);

  if (!runId) return null;

  const panelClass = isMaximized
    ? "run-drawer__panel run-drawer__panel--max"
    : "run-drawer__panel";

  return (
    <div
      className="run-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={t("activity.runDetailTitle")}
      onClick={onClose}
      data-testid="run-detail-drawer"
    >
      <aside
        className={panelClass}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="run-drawer__head">
          <span className="run-drawer__title">
            {t("activity.runDetailTitle")}
          </span>
          <div className="run-drawer__head-actions">
            <button
              type="button"
              className="run-drawer__icon-btn"
              onClick={() => setIsMaximized((v) => !v)}
              aria-label={t(isMaximized ? "common.restore" : "common.maximize")}
              title={t(isMaximized ? "common.restore" : "common.maximize")}
              data-testid="run-drawer-maximize"
            >
              {isMaximized ? (
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M5 1v4H1M11 1v4h4M5 15v-4H1M11 15v-4h4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M1 5V1h4M15 5V1h-4M1 11v4h4M15 11v4h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
            <button
              type="button"
              className="run-drawer__icon-btn run-drawer__close"
              onClick={onClose}
              aria-label={t("common.close")}
              data-testid="run-drawer-close"
            >
              &times;
            </button>
          </div>
        </header>
        <div className="run-drawer__body">
          <RunDetailPanel runId={runId} />
        </div>
      </aside>
    </div>
  );
}
