import { useTranslation } from "react-i18next";
import type { Team } from "@o-team/shared";
import "./LibraryTeamCard.css";

/** Props for the LibraryTeamCard component. */
export interface LibraryTeamCardProps {
  team: Team;
}

/** Color mapping for team source badges. */
const SOURCE_LABELS: Record<Team["source"], string> = {
  zip: "ZIP",
  git: "GIT",
  local: "LOCAL",
  demo: "DEMO",
};

/**
 * LibraryTeamCard displays a compact, draggable team card in the library panel.
 *
 * Sets drag data with MIME type "application/oteam-team" containing teamId,
 * teamSlug, and teamName for drop handling on the workflow canvas.
 */
export function LibraryTeamCard({ team }: LibraryTeamCardProps): JSX.Element {
  const { t } = useTranslation();
  const handleDragStart = (event: React.DragEvent<HTMLDivElement>): void => {
    const data = JSON.stringify({
      teamId: team._id,
      teamSlug: team.slug,
      teamName: team.name,
    });
    event.dataTransfer.setData("application/oteam-team", data);
    event.dataTransfer.setData("text/plain", data);
    event.dataTransfer.effectAllowed = "move";
  };

  return (
    <div
      className="library-card"
      draggable="true"
      onDragStart={handleDragStart}
    >
      <div className="library-card__name">{team.name}</div>
      <div className="library-card__meta">
        <span className={`library-card__source library-card__source--${team.source}`}>
          {SOURCE_LABELS[team.source]}
        </span>
        <span className="library-card__agents">{t("teams.agentCount", { count: team.agentCount })}</span>
      </div>
    </div>
  );
}
