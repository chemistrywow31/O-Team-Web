import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import "./PromptViewer.css";

export interface PromptViewerProps {
  content: string | null;
  loading: boolean;
  onClose: () => void;
}

/**
 * PromptViewer renders a read-only overlay showing the assembled prompt
 * that was sent to a node's claude -p process.
 *
 * - Full overlay with backdrop click to close
 * - Escape key to close
 * - Monospace pre-formatted content
 * - Shows loading state or empty state when content is null
 */
export function PromptViewer({ content, loading, onClose }: PromptViewerProps): JSX.Element {
  const { t } = useTranslation();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="prompt-viewer-overlay"
      onClick={onClose}
      data-testid="prompt-viewer-overlay"
    >
      <div
        className="prompt-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={t("execution.promptViewerTitle")}
        onClick={(e) => e.stopPropagation()}
        data-testid="prompt-viewer"
      >
        <div className="prompt-viewer__header">
          <h3 className="prompt-viewer__title">{t("execution.promptViewerTitle")}</h3>
          <button
            className="prompt-viewer__close"
            onClick={onClose}
            type="button"
            aria-label={t("common.close")}
            data-testid="prompt-viewer-close"
          >
            {"\u2715"}
          </button>
        </div>
        <div className="prompt-viewer__content">
          {loading && (
            <p className="prompt-viewer__loading">{t("common.loading")}</p>
          )}
          {!loading && content === null && (
            <p className="prompt-viewer__empty">{t("execution.promptNotAvailable")}</p>
          )}
          {!loading && content !== null && (
            <pre className="prompt-viewer__pre">{content}</pre>
          )}
        </div>
      </div>
    </div>
  );
}
