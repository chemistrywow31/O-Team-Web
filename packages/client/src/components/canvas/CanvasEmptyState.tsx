import { useTranslation } from "react-i18next";
import "./CanvasEmptyState.css";

interface CanvasEmptyStateProps {
  onLoadWorkflow: () => void;
}

/**
 * Centered overlay shown on an empty canvas to guide first-time users.
 *
 * Displays a left-pointing arrow with a drag hint and a "Load workflow" link.
 * The container is pointer-events: none so it does not block canvas drag-drop;
 * only the load button is interactive.
 */
export function CanvasEmptyState({ onLoadWorkflow }: CanvasEmptyStateProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="canvas-empty-state" aria-hidden="true">
      <span className="canvas-empty-state__arrow">&#8592;</span>
      <span className="canvas-empty-state__hint">{t("canvas.emptyDragHint")}</span>
      <span className="canvas-empty-state__divider">{t("canvas.emptyOr")}</span>
      <button
        type="button"
        className="canvas-empty-state__load-btn"
        onClick={onLoadWorkflow}
        aria-hidden="false"
        tabIndex={0}
      >
        {t("canvas.emptyLoadWorkflow")}
      </button>
    </div>
  );
}
