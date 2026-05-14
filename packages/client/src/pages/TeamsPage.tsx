import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamStore } from "../stores/teamStore";
import { useUIStore } from "../stores/uiStore";
import { loadDemoTeams } from "../lib/onboarding-api";
import { TeamGrid } from "../components/teams/TeamGrid";
import { TeamDetailPanel } from "../components/teams/TeamDetailPanel";
import { UnifiedImportDialog } from "../components/teams/UnifiedImportDialog";
import "./TeamsPage.css";

/**
 * TeamsPage — the AI-agent-team library.
 *
 * Uses the unified import dialog (replacing the 3-tab ZIP/Git/Local picker),
 * a Graffiti hero band with primary + demo CTAs, and reuses the existing
 * TeamGrid + TeamDetailPanel for browsing and detail.
 */
export function TeamsPage(): JSX.Element {
  const { t } = useTranslation();
  const teams = useTeamStore((s) => s.teams);
  const isLoading = useTeamStore((s) => s.isLoading);
  const fetchTeams = useTeamStore((s) => s.fetchTeams);
  const selectTeam = useTeamStore((s) => s.selectTeam);
  const selectedTeam = useTeamStore((s) => s.selectedTeam);

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    void fetchTeams();
  }, [fetchTeams]);

  const handleLoadDemo = async (): Promise<void> => {
    setIsDemoLoading(true);
    try {
      await loadDemoTeams();
      await fetchTeams();
      useUIStore.getState().addToast({
        type: "success",
        message: t("teams.demoLoaded"),
      });
    } catch {
      useUIStore.getState().addToast({
        type: "error",
        message: t("teams.demoLoadFailed"),
      });
    } finally {
      setIsDemoLoading(false);
    }
  };

  const filteredTeams = useMemo(() => {
    if (!search.trim()) return teams;
    const q = search.toLowerCase();
    return teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q),
    );
  }, [teams, search]);

  const isEmpty = teams.length === 0;

  return (
    <div className="teams-page" data-testid="teams-page">
      <section className="teams-hero">
        <div className="teams-hero__content">
          <span className="teams-hero__eyebrow">{t("teams.heroEyebrow")}</span>
          <h1 className="teams-hero__title">{t("teams.title")}</h1>
          <p className="teams-hero__sub">{t("teams.heroSub")}</p>
          <div className="teams-hero__actions">
            <button
              className="teams-hero__cta teams-hero__cta--primary"
              onClick={() => setIsImportOpen(true)}
              type="button"
              data-testid="teams-import-btn"
            >
              <span className="teams-hero__cta-icon" aria-hidden="true">+</span>
              {t("teams.importTeam")}
            </button>
            <button
              className="teams-hero__cta"
              onClick={() => void handleLoadDemo()}
              disabled={isDemoLoading}
              type="button"
              data-testid="teams-demo-btn"
            >
              {isDemoLoading ? t("common.loading") : t("teams.loadDemo")}
            </button>
          </div>
        </div>
        <div className="teams-hero__art" aria-hidden="true">
          <div className="teams-hero__ring teams-hero__ring--1" />
          <div className="teams-hero__ring teams-hero__ring--2" />
          <div className="teams-hero__ring teams-hero__ring--3" />
        </div>
      </section>

      {isLoading && isEmpty ? (
        <div className="teams-page__loading">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="teams-page__skeleton" />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="teams-page__empty">
          <div className="teams-page__empty-icon" aria-hidden="true">◎</div>
          <h2 className="teams-page__empty-title">{t("teams.emptyHeadline")}</h2>
          <p className="teams-page__empty-sub">{t("teams.emptyDescription")}</p>
          <div className="teams-page__empty-actions">
            <button
              className="teams-hero__cta teams-hero__cta--primary"
              onClick={() => setIsImportOpen(true)}
              type="button"
            >
              {t("teams.importTeam")}
            </button>
            <button
              className="teams-hero__cta"
              onClick={() => void handleLoadDemo()}
              disabled={isDemoLoading}
              type="button"
            >
              {isDemoLoading ? t("common.loading") : t("teams.loadDemo")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="teams-page__toolbar">
            <input
              type="search"
              className="teams-page__search"
              placeholder={t("teams.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="teams-search"
            />
            <span className="teams-page__count">
              {t("teams.countLabel", { count: filteredTeams.length })}
            </span>
          </div>
          {filteredTeams.length === 0 ? (
            <div className="teams-page__no-match">
              {t("teams.noMatch", { query: search })}
            </div>
          ) : (
            <TeamGrid
              teams={filteredTeams}
              onCardClick={(id) => void selectTeam(id)}
            />
          )}
        </>
      )}

      <UnifiedImportDialog
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={() => void fetchTeams()}
      />

      {selectedTeam && <TeamDetailPanel />}
    </div>
  );
}
