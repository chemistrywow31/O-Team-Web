import { useTranslation } from "react-i18next";
import type { Team } from "@o-team/shared";
import "./TeamCard.css";

/** Props for the TeamCard component. */
export interface TeamCardProps {
  team: Team;
  onClick: (teamId: string) => void;
}

/** Color mapping for team source badges. */
const SOURCE_LABELS: Record<Team["source"], string> = {
  zip: "ZIP",
  git: "GIT",
  local: "LOCAL",
  demo: "DEMO",
};

/**
 * Truncate a line to maxLen characters with ellipsis.
 *
 * @param line - Input string
 * @param maxLen - Maximum character count before truncation
 * @returns Truncated string
 */
function truncateLine(line: string, maxLen: number): string {
  return line.length > maxLen ? line.slice(0, maxLen) + "..." : line;
}

/**
 * TeamCard displays a summary of a team in a clickable card.
 *
 * Shows team name, source badge (colored by type), agent count, and
 * a 2-line preview of claudeMdPreview.
 */
export function TeamCard({ team, onClick }: TeamCardProps): JSX.Element {
  const { t } = useTranslation();
  const previewLines = team.claudeMdPreview
    .split("\n")
    .slice(0, 2)
    .map((line) => truncateLine(line, 80))
    .join("\n");

  return (
    <div
      className="team-card"
      onClick={() => onClick(team._id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick(team._id);
      }}
    >
      <div className="team-card__name">{team.name}</div>
      <div className="team-card__meta">
        <span className={`team-card__source team-card__source--${team.source}`}>
          {SOURCE_LABELS[team.source]}
        </span>
        <span className="team-card__agents">{t("teams.agentCount", { count: team.agentCount })}</span>
        {team.entrySkill ? (
          <span className="team-card__entry-skill" title={t("teams.entrySkillTitle") ?? ""}>
            /{team.entrySkill}
          </span>
        ) : (
          <span className="team-card__entry-skill team-card__entry-skill--plain">
            {t("teams.plainPrompt")}
          </span>
        )}
      </div>
      <div className="team-card__preview">{previewLines}</div>
    </div>
  );
}
