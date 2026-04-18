import { useTranslation } from "react-i18next";
import type { Workflow } from "@o-team/shared";
import "./WorkflowListItem.css";

/** Format a date as a relative time string (e.g., "5m ago", "3h ago"). */
function formatRelativeTime(date: Date): string {
  const now = Date.now();
  const then = new Date(date).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

/** Props for WorkflowListItem. */
interface WorkflowListItemProps {
  workflow: Workflow;
  mode: "workflow" | "template";
  onOpen: (workflow: Workflow) => void;
  onDelete: (workflow: Workflow) => void;
}

/**
 * WorkflowListItem renders a single row in the browser list.
 *
 * Displays the workflow name, node count, relative time (workflow mode only),
 * and action buttons (Open/Use Template + Delete).
 */
export function WorkflowListItem({ workflow, mode, onOpen, onDelete }: WorkflowListItemProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="wf-list-item" data-testid="wf-list-item">
      <div className="wf-list-item__info">
        <span className="wf-list-item__name">{workflow.name}</span>
        <span className="wf-list-item__meta">
          {t("browser.nodeCount", { count: workflow.nodes.length })}
        </span>
        {mode === "workflow" && (
          <span className="wf-list-item__time">
            {formatRelativeTime(workflow.updatedAt)}
          </span>
        )}
      </div>
      <div className="wf-list-item__actions">
        <button
          className="wf-list-item__btn"
          onClick={() => onOpen(workflow)}
          data-testid="wf-item-open"
        >
          {mode === "workflow" ? t("browser.open") : t("browser.useTemplate")}
        </button>
        <button
          className="wf-list-item__btn wf-list-item__btn--danger"
          onClick={() => onDelete(workflow)}
          data-testid="wf-item-delete"
        >
          {t("common.delete")}
        </button>
      </div>
    </div>
  );
}
