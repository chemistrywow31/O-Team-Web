import { useTranslation } from "react-i18next";
import "./ImportPreviewDialog.css";

/** Props for the ImportPreviewDialog component. */
export interface ImportPreviewDialogProps {
  open: boolean;
  name: string;
  nodeCount: number;
  edgeCount: number;
  unresolvedTeams: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * ImportPreviewDialog shows a preview of a YAML workflow import.
 *
 * Displays the workflow name, node/edge counts, and any unresolved
 * team slugs as warnings before the user confirms loading onto canvas.
 */
export function ImportPreviewDialog({
  open,
  name,
  nodeCount,
  edgeCount,
  unresolvedTeams,
  onConfirm,
  onCancel,
}: ImportPreviewDialogProps): JSX.Element | null {
  const { t } = useTranslation();

  if (!open) return null;

  return (
    <div className="import-preview__overlay" onClick={onCancel} data-testid="import-preview-overlay">
      <div
        className="import-preview__card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={t("canvas.importPreview")}
        data-testid="import-preview-dialog"
      >
        <h2 className="import-preview__title">{t("canvas.importPreview")}</h2>
        <p className="import-preview__message">{t("canvas.importPreviewMessage")}</p>

        <div className="import-preview__stats">
          <div className="import-preview__stat">
            <span className="import-preview__stat-label">{t("canvas.importName")}</span>
            <span className="import-preview__stat-value">{name}</span>
          </div>
          <div className="import-preview__stat">
            <span className="import-preview__stat-label">{t("canvas.importNodes")}</span>
            <span className="import-preview__stat-value">{nodeCount}</span>
          </div>
          <div className="import-preview__stat">
            <span className="import-preview__stat-label">{t("canvas.importEdges")}</span>
            <span className="import-preview__stat-value">{edgeCount}</span>
          </div>
        </div>

        {unresolvedTeams.length > 0 && (
          <div className="import-preview__warning" data-testid="unresolved-teams-warning">
            <span className="import-preview__warning-icon">&#9888;</span>
            <div className="import-preview__warning-content">
              <p className="import-preview__warning-title">{t("canvas.unresolvedTeams")}</p>
              <p className="import-preview__warning-text">{t("canvas.unresolvedTeamsWarning")}</p>
              <div className="import-preview__slug-list">
                {unresolvedTeams.map((slug) => (
                  <span key={slug} className="import-preview__slug">{slug}</span>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="import-preview__actions">
          <button
            className="import-preview__btn"
            onClick={onCancel}
            data-testid="import-preview-cancel"
          >
            {t("canvas.importCancel")}
          </button>
          <button
            className="import-preview__btn import-preview__btn--primary"
            onClick={onConfirm}
            data-testid="import-preview-confirm"
          >
            {t("canvas.importConfirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
