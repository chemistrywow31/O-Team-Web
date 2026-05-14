import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Workflow, Team, Run } from "@o-team/shared";
import { useRunStore } from "../stores/runStore";
import { useTeamStore } from "../stores/teamStore";
import { useDashboardSocket } from "../hooks/useDashboardSocket";
import { fetchWorkflows } from "../lib/workflows-api";
import { formatDuration } from "../utils/duration";
import { RunStatusIcon } from "../components/runs/RunStatusIcon";
import "./HomePage.css";

/**
 * HomePage — the new primary landing page.
 *
 * Merges the old Dashboard + Teams quick-access + recent workflows
 * into a single, glanceable entry point.
 *
 * Layout:
 *   1. Hero CTA (new workflow / open workflow)
 *   2. Recent workflows grid
 *   3. Teams strip
 *   4. Active runs ticker
 */
export function HomePage(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const teams = useTeamStore((s) => s.teams);
  const fetchTeams = useTeamStore((s) => s.fetchTeams);

  const dashboardRuns = useRunStore((s) => s.dashboardRuns);
  const historyRuns = useRunStore((s) => s.historyRuns);
  const fetchDashboardRuns = useRunStore((s) => s.fetchDashboardRuns);
  const fetchHistoryRuns = useRunStore((s) => s.fetchHistoryRuns);

  const activeRunIds = dashboardRuns.map((r) => r.runId);
  useDashboardSocket(activeRunIds);

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loadingWorkflows, setLoadingWorkflows] = useState(true);

  useEffect(() => {
    if (teams.length === 0) void fetchTeams();
    void fetchDashboardRuns().catch(() => {});
    void fetchHistoryRuns({ limit: 5 }).catch(() => {});

    setLoadingWorkflows(true);
    fetchWorkflows(false)
      .then((list) => setWorkflows(list))
      .catch(() => setWorkflows([]))
      .finally(() => setLoadingWorkflows(false));
  }, [teams.length, fetchTeams, fetchDashboardRuns, fetchHistoryRuns]);

  const recentWorkflows = useMemo(() => {
    const sorted = [...workflows].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    return sorted.slice(0, 6);
  }, [workflows]);

  return (
    <div className="home-page" data-testid="home-page">
      <HeroSection onNewWorkflow={() => navigate("/w")} />

      <WorkflowsSection
        loading={loadingWorkflows}
        workflows={recentWorkflows}
        onOpen={(id) => navigate(`/w/${id}`)}
        onCreate={() => navigate("/w")}
      />

      <TeamsStrip
        teams={teams}
        onImport={() => navigate("/teams")}
        onOpen={() => navigate("/teams")}
      />

      <ActiveRunsTicker
        activeRuns={dashboardRuns}
        historyRuns={historyRuns}
        onOpenRun={(runId) => navigate(`/runs/${runId}`)}
        onOpenAll={() => navigate("/activity")}
      />
    </div>
  );
}

/* ── Hero ────────────────────────────────────────────────────────────── */

function HeroSection({ onNewWorkflow }: { onNewWorkflow: () => void }): JSX.Element {
  const { t } = useTranslation();
  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero__content">
        <span className="home-hero__eyebrow">{t("home.eyebrow")}</span>
        <h1 className="home-hero__title" id="home-hero-title">
          {t("home.heroTitle")}
        </h1>
        <p className="home-hero__sub">{t("home.heroSub")}</p>
        <div className="home-hero__actions">
          <button
            className="home-hero__cta home-hero__cta--primary"
            onClick={onNewWorkflow}
            type="button"
            data-testid="home-new-workflow"
          >
            <span className="home-hero__cta-icon" aria-hidden="true">+</span>
            {t("home.newWorkflow")}
          </button>
        </div>
      </div>
      <div className="home-hero__art" aria-hidden="true">
        <div className="home-hero__orb home-hero__orb--acid" />
        <div className="home-hero__orb home-hero__orb--cyan" />
        <div className="home-hero__orb home-hero__orb--magenta" />
      </div>
    </section>
  );
}

/* ── Recent Workflows ────────────────────────────────────────────────── */

interface WorkflowsSectionProps {
  loading: boolean;
  workflows: Workflow[];
  onOpen: (id: string) => void;
  onCreate: () => void;
}

function WorkflowsSection({
  loading,
  workflows,
  onOpen,
  onCreate,
}: WorkflowsSectionProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <section className="home-section" aria-labelledby="home-workflows-title">
      <div className="home-section__header">
        <h2 className="home-section__title" id="home-workflows-title">
          {t("home.recentWorkflows")}
        </h2>
      </div>

      {loading ? (
        <div className="home-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="home-card home-card--skeleton" />
          ))}
        </div>
      ) : workflows.length === 0 ? (
        <EmptyWorkflows onCreate={onCreate} />
      ) : (
        <div className="home-grid">
          {workflows.map((wf) => (
            <WorkflowCard key={wf._id} workflow={wf} onOpen={onOpen} />
          ))}
          <button
            className="home-card home-card--add"
            onClick={onCreate}
            type="button"
            data-testid="home-add-workflow"
          >
            <span className="home-card__plus" aria-hidden="true">+</span>
            <span>{t("home.newWorkflow")}</span>
          </button>
        </div>
      )}
    </section>
  );
}

function WorkflowCard({
  workflow,
  onOpen,
}: {
  workflow: Workflow;
  onOpen: (id: string) => void;
}): JSX.Element {
  const { t } = useTranslation();
  const nodeCount = workflow.nodes?.length ?? 0;
  const updated = new Date(workflow.updatedAt);
  return (
    <button
      className="home-card"
      onClick={() => onOpen(workflow._id)}
      type="button"
      data-testid={`home-workflow-${workflow._id}`}
    >
      <div className="home-card__title">{workflow.name || t("canvas.untitledWorkflow")}</div>
      <div className="home-card__meta">
        <span className="home-card__nodes">
          <span className="home-card__dot" aria-hidden="true" />
          {t("home.nodeCount", { count: nodeCount })}
        </span>
        <span className="home-card__date">{updated.toLocaleDateString()}</span>
      </div>
      <div className="home-card__run">
        <span className="home-card__run-arrow" aria-hidden="true">▶</span>
        {t("home.openAndRun")}
      </div>
    </button>
  );
}

function EmptyWorkflows({ onCreate }: { onCreate: () => void }): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="home-empty">
      <div className="home-empty__icon" aria-hidden="true">⚡</div>
      <p className="home-empty__title">{t("home.emptyTitle")}</p>
      <p className="home-empty__sub">{t("home.emptySub")}</p>
      <button
        className="home-hero__cta home-hero__cta--primary"
        onClick={onCreate}
        type="button"
      >
        {t("home.newWorkflow")}
      </button>
    </div>
  );
}

/* ── Teams Strip ─────────────────────────────────────────────────────── */

interface TeamsStripProps {
  teams: Team[];
  onImport: () => void;
  onOpen: () => void;
}

function TeamsStrip({ teams, onImport, onOpen }: TeamsStripProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <section className="home-section" aria-labelledby="home-teams-title">
      <div className="home-section__header">
        <h2 className="home-section__title" id="home-teams-title">
          {t("home.yourTeams")}
        </h2>
        <button
          className="home-section__link"
          onClick={onOpen}
          type="button"
        >
          {t("home.manageTeams")} →
        </button>
      </div>

      {teams.length === 0 ? (
        <div className="home-teams">
          <div className="home-teams__empty">
            <p>{t("teams.noTeamsSubtext")}</p>
            <button
              className="home-hero__cta"
              onClick={onImport}
              type="button"
            >
              {t("teams.importTeam")}
            </button>
          </div>
        </div>
      ) : (
        <div className="home-teams">
          {teams.slice(0, 8).map((team) => (
            <div key={team._id} className="home-team-chip" title={team.slug}>
              <span className="home-team-chip__avatar" aria-hidden="true">
                {team.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="home-team-chip__name">{team.name}</span>
              <span className="home-team-chip__count">
                {t("teams.agentCount", { count: team.agentCount })}
              </span>
            </div>
          ))}
          <button
            className="home-team-chip home-team-chip--add"
            onClick={onImport}
            type="button"
          >
            <span aria-hidden="true">+</span>
            {t("teams.importTeam")}
          </button>
        </div>
      )}
    </section>
  );
}

/* ── Active Runs Ticker ──────────────────────────────────────────────── */

interface ActiveRunsTickerProps {
  activeRuns: Run[];
  historyRuns: Run[];
  onOpenRun: (runId: string) => void;
  onOpenAll: () => void;
}

function ActiveRunsTicker({
  activeRuns,
  historyRuns,
  onOpenRun,
  onOpenAll,
}: ActiveRunsTickerProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <section className="home-section" aria-labelledby="home-activity-title">
      <div className="home-section__header">
        <h2 className="home-section__title" id="home-activity-title">
          {t("home.recentActivity")}
        </h2>
        <button className="home-section__link" onClick={onOpenAll} type="button">
          {t("home.viewAll")} →
        </button>
      </div>

      {activeRuns.length === 0 && historyRuns.length === 0 ? (
        <div className="home-ticker home-ticker--empty">
          {t("home.noActivity")}
        </div>
      ) : (
        <div className="home-ticker">
          {activeRuns.map((run) => {
            const total = run.nodes.length;
            const done = run.nodes.filter((n) => n.state === "COMPLETE").length;
            return (
              <button
                key={run.runId}
                className="home-ticker__item home-ticker__item--active"
                onClick={() => onOpenRun(run.runId)}
                type="button"
              >
                <span className="home-ticker__pulse" aria-hidden="true" />
                <span className="home-ticker__name">{run.workflowSnapshot.name}</span>
                <span className="home-ticker__progress">
                  {done}/{total}
                </span>
                <span className="home-ticker__badge home-ticker__badge--live">
                  {t("home.running")}
                </span>
              </button>
            );
          })}
          {historyRuns.slice(0, 3).map((run) => (
            <button
              key={run.runId}
              className="home-ticker__item"
              onClick={() => onOpenRun(run.runId)}
              type="button"
            >
              <RunStatusIcon state={run.state} size="sm" />
              <span className="home-ticker__name">{run.workflowSnapshot.name}</span>
              <span className="home-ticker__progress">
                {formatDuration(run.startedAt ?? null, run.finishedAt ?? null)}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
