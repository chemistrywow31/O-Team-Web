import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  ClaudeAgentInfo,
  ClaudeRuleInfo,
  ClaudeSkillInfo,
} from "@o-team/shared";
import { useUIStore } from "../../stores/uiStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useTeamStore } from "../../stores/teamStore";
import { useRunStore } from "../../stores/runStore";
import { useActivity } from "../../hooks/useActivity";
import type { ActiveAgent } from "../../hooks/useChat";
import { AssetDetailDrawer, type AssetRef } from "../teams/AssetDetailDrawer";
import "./TeamInternalsPanel.css";

/**
 * Matches a runtime-active agent against a static `.claude/agents/*.md` entry.
 *
 * Server-side agent names are typically the display name (e.g. "Backend Engineer"),
 * while the static info stores both the file stem (`backend-engineer`) and the
 * frontmatter display name. We match case-insensitively on either.
 */
function findActiveAgent(
  agent: ClaudeAgentInfo,
  activeAgents: ActiveAgent[],
): ActiveAgent | undefined {
  const candidates: string[] = [agent.name.toLowerCase()];
  if (agent.displayName) candidates.push(agent.displayName.toLowerCase());
  return activeAgents.find((live) => {
    const liveName = live.agentName.toLowerCase();
    const liveType = live.agentType.toLowerCase();
    return candidates.includes(liveName) || candidates.includes(liveType);
  });
}

/**
 * Floating panel that shows the `.claude/` assets (agents, skills, rules)
 * bundled with the Team that backs the currently selected canvas node.
 *
 * When a run is active and agents are executing inside that node's Team,
 * matching agent rows light up and display the tool they are currently running.
 */
export function TeamInternalsPanel(): JSX.Element | null {
  const { t } = useTranslation();
  const nodeId = useUIStore((s) => s.teamInternalsNodeId);
  const closeTeamInternals = useUIStore((s) => s.closeTeamInternals);
  const nodes = useWorkflowStore((s) => s.nodes);
  const teams = useTeamStore((s) => s.teams);
  const activeRun = useRunStore((s) => s.activeRun);

  const node = nodeId ? nodes.find((n) => n.id === nodeId) ?? null : null;
  const team = node ? teams.find((tm) => tm._id === node.teamId) ?? null : null;
  const assets = team?.claudeAssets;

  // Live agent activity for this node — empty when not executing
  const { activeAgents } = useActivity(activeRun?.runId ?? null, nodeId);

  const [selectedAsset, setSelectedAsset] = useState<AssetRef | null>(null);

  const agentRows = useMemo(() => {
    if (!assets) return [];
    return assets.agents.map((agent) => ({
      agent,
      live: findActiveAgent(agent, activeAgents),
    }));
  }, [assets, activeAgents]);

  if (!nodeId) return null;

  return (
    <div
      className="team-internals"
      role="dialog"
      aria-modal="false"
      aria-label={t("canvas.teamInternalsTitle")}
      data-testid="team-internals-panel"
    >
      <div className="team-internals__header">
        <div className="team-internals__title">
          <span className="team-internals__title-main">
            {team?.name ?? node?.label ?? t("canvas.teamInternalsTitle")}
          </span>
          <span className="team-internals__title-sub">{t("canvas.teamInternalsTitle")}</span>
        </div>
        <button
          type="button"
          className="team-internals__close"
          onClick={closeTeamInternals}
          aria-label={t("common.close")}
          data-testid="team-internals-close"
        >
          {"\u00d7"}
        </button>
      </div>

      <div className="team-internals__body">
        {!team || !assets ? (
          <div className="team-internals__empty">{t("canvas.teamInternalsUnavailable")}</div>
        ) : (
          <>
            <Section
              title={t("canvas.statsAgents")}
              count={assets.agents.length}
              emptyLabel={t("canvas.teamInternalsNoAgents")}
            >
              {agentRows.map(({ agent, live }) => (
                <AgentRow
                  key={agent.name}
                  agent={agent}
                  live={live}
                  onOpen={() =>
                    team &&
                    setSelectedAsset({
                      teamId: team._id,
                      kind: "agent",
                      name: agent.name,
                      displayName: agent.displayName,
                    })
                  }
                />
              ))}
            </Section>

            <Section
              title={t("canvas.statsSkills")}
              count={assets.skills.length}
              emptyLabel={t("canvas.teamInternalsNoSkills")}
            >
              {assets.skills.map((skill) => (
                <SkillRow
                  key={skill.name}
                  skill={skill}
                  onOpen={() =>
                    team &&
                    setSelectedAsset({
                      teamId: team._id,
                      kind: "skill",
                      name: skill.name,
                      displayName: skill.displayName,
                    })
                  }
                />
              ))}
            </Section>

            <Section
              title={t("canvas.statsRules")}
              count={assets.rules.length}
              emptyLabel={t("canvas.teamInternalsNoRules")}
            >
              {assets.rules.map((rule) => (
                <RuleRow
                  key={rule.name}
                  rule={rule}
                  onOpen={() =>
                    team &&
                    setSelectedAsset({
                      teamId: team._id,
                      kind: "rule",
                      name: rule.name,
                      displayName: rule.displayName,
                    })
                  }
                />
              ))}
            </Section>
          </>
        )}
      </div>

      <AssetDetailDrawer asset={selectedAsset} onClose={() => setSelectedAsset(null)} />
    </div>
  );
}

interface SectionProps {
  title: string;
  count: number;
  emptyLabel: string;
  children: React.ReactNode;
}

function Section({ title, count, emptyLabel, children }: SectionProps): JSX.Element {
  return (
    <section className="team-internals__section">
      <h3 className="team-internals__section-title">
        <span>{title}</span>
        <span className="team-internals__section-count">{count}</span>
      </h3>
      {count === 0 ? (
        <div className="team-internals__empty-row">{emptyLabel}</div>
      ) : (
        <ul className="team-internals__list">{children}</ul>
      )}
    </section>
  );
}

function AgentRow({
  agent,
  live,
  onOpen,
}: {
  agent: ClaudeAgentInfo;
  live: ActiveAgent | undefined;
  onOpen: () => void;
}): JSX.Element {
  const { t } = useTranslation();
  const isLive = live !== undefined;
  const displayName = agent.displayName ?? agent.name;
  return (
    <li
      className={`team-internals__row team-internals__row--clickable${isLive ? " team-internals__row--active" : ""}`}
      data-active={isLive ? "true" : undefined}
      data-testid="team-internals-agent-row"
    >
      <button
        type="button"
        className="team-internals__row-btn"
        onClick={onOpen}
        aria-label={t("teams.viewFull")}
      >
        <div className="team-internals__row-name">
          {isLive && <span className="team-internals__pulse" aria-hidden="true" />}
          <span className="team-internals__row-title">{displayName}</span>
          <span className="team-internals__row-slug">{agent.name}</span>
        </div>
        {agent.description && (
          <div className="team-internals__row-desc">{agent.description}</div>
        )}
        {isLive && (
          <div className="team-internals__row-live">
            <span className="team-internals__row-live-label">
              {t("canvas.teamInternalsRunning")}
            </span>
            {live.lastTool && (
              <span className="team-internals__row-live-tool">{live.lastTool}</span>
            )}
            {live.description && (
              <span className="team-internals__row-live-desc">{live.description}</span>
            )}
          </div>
        )}
      </button>
    </li>
  );
}

function SkillRow({
  skill,
  onOpen,
}: {
  skill: ClaudeSkillInfo;
  onOpen: () => void;
}): JSX.Element {
  const { t } = useTranslation();
  const displayName = skill.displayName ?? skill.name;
  return (
    <li className="team-internals__row team-internals__row--clickable" data-testid="team-internals-skill-row">
      <button
        type="button"
        className="team-internals__row-btn"
        onClick={onOpen}
        aria-label={t("teams.viewFull")}
      >
        <div className="team-internals__row-name">
          <span className="team-internals__row-title">{displayName}</span>
          <span className="team-internals__row-slug">{skill.name}</span>
          {skill.disableModelInvocation && (
            <span
              className="team-internals__badge"
              title={t("canvas.teamInternalsEntrySkillHint")}
            >
              {t("canvas.teamInternalsEntryBadge")}
            </span>
          )}
        </div>
        {skill.description && (
          <div className="team-internals__row-desc">{skill.description}</div>
        )}
      </button>
    </li>
  );
}

function RuleRow({
  rule,
  onOpen,
}: {
  rule: ClaudeRuleInfo;
  onOpen: () => void;
}): JSX.Element {
  const { t } = useTranslation();
  const displayName = rule.displayName ?? rule.name;
  return (
    <li className="team-internals__row team-internals__row--clickable" data-testid="team-internals-rule-row">
      <button
        type="button"
        className="team-internals__row-btn"
        onClick={onOpen}
        aria-label={t("teams.viewFull")}
      >
        <div className="team-internals__row-name">
          <span className="team-internals__row-title">{displayName}</span>
          <span className="team-internals__row-slug">{rule.name}</span>
        </div>
        {rule.description && (
          <div className="team-internals__row-desc">{rule.description}</div>
        )}
      </button>
    </li>
  );
}
