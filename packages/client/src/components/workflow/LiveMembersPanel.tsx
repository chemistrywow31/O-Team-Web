import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ClaudeAgentInfo } from "@o-team/shared";
import type { ActiveAgent } from "../../hooks/useChat";
import { useTeamStore } from "../../stores/teamStore";
import { useRunStore } from "../../stores/runStore";
import { AssetDetailDrawer, type AssetRef } from "../teams/AssetDetailDrawer";
import "./LiveMembersPanel.css";

interface LiveMembersPanelProps {
  /** Currently selected workflow node id (a team node), or null. */
  nodeId: string | null;
  /** Active agents reported via socket — used to highlight running members. */
  activeAgents: ActiveAgent[];
}

/**
 * Live execution Members section: lists every agent of the selected node's
 * team and highlights the one(s) currently running via the agent:activity
 * socket events. Click a row to open the full agent prompt (AssetDetailDrawer).
 *
 * Unlike ActivityMonitor (which only shows "currently active"), this section
 * shows the full roster — the user sees the team composition at a glance and
 * which member is doing the work right now.
 */
export function LiveMembersPanel({ nodeId, activeAgents }: LiveMembersPanelProps): JSX.Element | null {
  const { t } = useTranslation();
  const teams = useTeamStore((s) => s.teams);
  const ensureTeamAssets = useTeamStore((s) => s.ensureTeamAssets);
  const activeRun = useRunStore((s) => s.activeRun);

  const [selectedAsset, setSelectedAsset] = useState<AssetRef | null>(null);

  const node = useMemo(() => {
    if (!nodeId || !activeRun) return null;
    return activeRun.nodes.find((n) => n.id === nodeId) ?? null;
  }, [nodeId, activeRun]);

  const team = useMemo(() => {
    if (!node?.teamId) return null;
    return teams.find((tm) => tm._id === node.teamId) ?? null;
  }, [node, teams]);

  // Trigger lazy backfill when this team predates the claudeAssets field.
  useEffect(() => {
    if (team && !team.claudeAssets) {
      void ensureTeamAssets(team._id);
    }
  }, [team, ensureTeamAssets]);

  const agents = team?.claudeAssets?.agents ?? [];

  const rows = useMemo(() => {
    return agents.map((agent) => ({
      agent,
      live: matchActiveAgent(agent, activeAgents),
    }));
  }, [agents, activeAgents]);

  if (!node) return null;
  if (node.nodeType === "prompt") return null; // prompt nodes have no team roster
  if (!team) {
    return (
      <section className="live-members live-members--empty" aria-label={t("workflow.liveMembersTitle")}>
        <h4 className="live-members__title">{t("workflow.liveMembersTitle")}</h4>
        <div className="live-members__hint">{t("workflow.liveMembersTeamMissing")}</div>
      </section>
    );
  }
  if (agents.length === 0) {
    return (
      <section className="live-members live-members--empty" aria-label={t("workflow.liveMembersTitle")}>
        <h4 className="live-members__title">{t("workflow.liveMembersTitle")}</h4>
        <div className="live-members__hint">{t("workflow.liveMembersNoAgents")}</div>
      </section>
    );
  }

  const activeCount = rows.filter((r) => r.live).length;

  return (
    <section className="live-members" aria-label={t("workflow.liveMembersTitle")}>
      <header className="live-members__header">
        <h4 className="live-members__title">{t("workflow.liveMembersTitle")}</h4>
        <span className="live-members__count">
          {t("workflow.liveMembersCount", { active: activeCount, total: rows.length })}
        </span>
      </header>
      <ul className="live-members__list">
        {rows.map(({ agent, live }) => (
          <li
            key={agent.name}
            className={`live-members__row${live ? " live-members__row--active" : ""}`}
            data-active={live ? "true" : undefined}
            data-testid="live-member-row"
          >
            <button
              type="button"
              className="live-members__row-btn"
              onClick={() =>
                setSelectedAsset({
                  teamId: team._id,
                  kind: "agent",
                  name: agent.name,
                  displayName: agent.displayName,
                })
              }
              aria-label={t("teams.viewFull")}
            >
              <span className="live-members__avatar" aria-hidden="true">
                {(agent.displayName ?? agent.name).slice(0, 1).toUpperCase()}
              </span>
              <div className="live-members__text">
                <div className="live-members__name-row">
                  {live && <span className="live-members__pulse" aria-hidden="true" />}
                  <span className="live-members__name">
                    {agent.displayName ?? agent.name}
                  </span>
                </div>
                {live ? (
                  <div className="live-members__status live-members__status--live">
                    {live.lastTool ? live.lastTool : t("workflow.liveMembersRunning")}
                  </div>
                ) : agent.description ? (
                  <div className="live-members__status">{agent.description}</div>
                ) : (
                  <div className="live-members__status live-members__status--idle">
                    {t("workflow.liveMembersIdle")}
                  </div>
                )}
              </div>
            </button>
          </li>
        ))}
      </ul>
      <AssetDetailDrawer asset={selectedAsset} onClose={() => setSelectedAsset(null)} />
    </section>
  );
}

/**
 * Match runtime ActiveAgent (`agentName` / `agentType`) against the static
 * `ClaudeAgentInfo` (file basename + frontmatter `name`). Case-insensitive.
 */
function matchActiveAgent(
  agent: ClaudeAgentInfo,
  activeAgents: ActiveAgent[],
): ActiveAgent | undefined {
  const candidates = [agent.name.toLowerCase()];
  if (agent.displayName) candidates.push(agent.displayName.toLowerCase());
  return activeAgents.find((live) => {
    const liveName = live.agentName.toLowerCase();
    const liveType = live.agentType.toLowerCase();
    return candidates.includes(liveName) || candidates.includes(liveType);
  });
}
