import { useTranslation } from "react-i18next";
import "./EmptyTeamsState.css";

/** Props for the EmptyTeamsState component. */
export interface EmptyTeamsStateProps {
  onUploadClick: () => void;
  onLoadDemo?: () => void;
  isDemoLoading?: boolean;
}

/**
 * EmptyTeamsState renders an empty state prompt when no teams exist.
 *
 * Displays a heading, subtext, and buttons to import or load demo teams.
 */
export function EmptyTeamsState({
  onUploadClick,
  onLoadDemo,
  isDemoLoading,
}: EmptyTeamsStateProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="empty-teams">
      <h2 className="empty-teams__heading">{t("teams.noTeamsYet")}</h2>
      <p className="empty-teams__subtext">{t("teams.noTeamsSubtext")}</p>
      <div className="empty-teams__actions">
        <button className="empty-teams__upload-btn" onClick={onUploadClick}>
          {t("teams.uploadTeam")}
        </button>
        {onLoadDemo && (
          <button
            className="empty-teams__demo-btn"
            onClick={onLoadDemo}
            disabled={isDemoLoading}
          >
            {isDemoLoading ? t("common.loading") : t("teams.loadDemo")}
          </button>
        )}
      </div>
    </div>
  );
}
