import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamStore } from "../stores/teamStore";
import { useUIStore } from "../stores/uiStore";
import { loadDemoTeams } from "../lib/onboarding-api";
import { TeamGrid } from "../components/teams/TeamGrid";
import { EmptyTeamsState } from "../components/teams/EmptyTeamsState";
import { TeamUploadDialog } from "../components/teams/TeamUploadDialog";
import { TeamDetailPanel } from "../components/teams/TeamDetailPanel";
import "./TeamsPage.css";

/**
 * TeamsPage is the main page for browsing and managing AI agent teams.
 *
 * Composes TeamGrid, EmptyTeamsState, TeamUploadDialog, and TeamDetailPanel
 * into a complete team management interface.
 */
export function TeamsPage(): JSX.Element {
  const { t } = useTranslation();
  const { teams, isLoading, fetchTeams, selectTeam, selectedTeam } = useTeamStore();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  useEffect(() => {
    void fetchTeams();
  }, [fetchTeams]);

  const handleLoadDemo = async () => {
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

  return (
    <div className="teams-page">
      <div className="teams-page__header">
        <h1 className="teams-page__title">{t("teams.title")}</h1>
        <div className="teams-page__header-actions">
          <button
            className="teams-page__demo-btn"
            onClick={() => void handleLoadDemo()}
            disabled={isDemoLoading}
          >
            {isDemoLoading ? t("common.loading") : t("teams.loadDemo")}
          </button>
          {teams.length > 0 && (
            <button
              className="teams-page__upload-btn"
              onClick={() => setIsUploadOpen(true)}
            >
              {t("teams.importTeam")}
            </button>
          )}
        </div>
      </div>

      {isLoading && teams.length === 0 ? (
        <div className="teams-page__loading">{t("teams.loadingTeams")}</div>
      ) : teams.length === 0 ? (
        <EmptyTeamsState
          onUploadClick={() => setIsUploadOpen(true)}
          onLoadDemo={() => void handleLoadDemo()}
          isDemoLoading={isDemoLoading}
        />
      ) : (
        <TeamGrid teams={teams} onCardClick={(id) => void selectTeam(id)} />
      )}

      <TeamUploadDialog
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
      />

      {selectedTeam && <TeamDetailPanel />}
    </div>
  );
}
