import type { Team } from "@o-team/shared";
import { TeamCard } from "./TeamCard";
import "./TeamGrid.css";

/** Props for the TeamGrid component. */
export interface TeamGridProps {
  teams: Team[];
  onCardClick: (teamId: string) => void;
}

/**
 * TeamGrid renders a responsive CSS Grid of TeamCard components.
 *
 * @param props - Teams array and click handler
 * @returns Grid of team cards
 */
export function TeamGrid({ teams, onCardClick }: TeamGridProps): JSX.Element {
  return (
    <div className="team-grid">
      {teams.map((team) => (
        <TeamCard key={team._id} team={team} onClick={onCardClick} />
      ))}
    </div>
  );
}
