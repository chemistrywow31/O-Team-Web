import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useTeamStore } from "../../stores/teamStore";
import { useUIStore } from "../../stores/uiStore";
import { useResizeHandle } from "../../hooks/useResizeHandle";
import { LibraryTeamCard } from "./LibraryTeamCard";
import "./TeamLibraryPanel.css";

/**
 * TeamLibraryPanel displays a searchable, collapsible list of team cards
 * in the left sidebar of the canvas page.
 *
 * Teams are fetched on mount if not already loaded. Cards are draggable
 * to the workflow canvas for node creation.
 */
export function TeamLibraryPanel(): JSX.Element {
  const { t } = useTranslation();
  const teams = useTeamStore((s) => s.teams);
  const fetchTeams = useTeamStore((s) => s.fetchTeams);
  const libraryPanelWidth = useUIStore((s) => s.libraryPanelWidth);
  const setLibraryPanelWidth = useUIStore((s) => s.setLibraryPanelWidth);
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsed, setCollapsed] = useState(false);

  const { handleRef: resizeHandleRef, isResizing } = useResizeHandle({
    direction: "horizontal",
    min: 160,
    max: 400,
    initial: libraryPanelWidth,
    onResize: setLibraryPanelWidth,
  });

  useEffect(() => {
    if (teams.length === 0) {
      void fetchTeams();
    }
  }, [teams.length, fetchTeams]);

  const filteredTeams = teams.filter((team) => {
    const query = searchQuery.toLowerCase();
    return (
      team.name.toLowerCase().includes(query) ||
      team.slug.toLowerCase().includes(query)
    );
  });

  return (
    <aside
      className={`team-library ${collapsed ? "team-library--collapsed" : ""}`}
      style={collapsed ? undefined : { width: libraryPanelWidth }}
      data-testid="team-library-panel"
    >
      {collapsed ? (
        <button
          className="team-library__toggle"
          onClick={() => setCollapsed(false)}
          title={t("canvas.expandLibrary")}
          aria-label={t("canvas.expandLibrary")}
        >
          &#x25B6;
        </button>
      ) : (
        <>
          <div className="team-library__header">
            <span className="team-library__title">{t("canvas.teamLibrary")}</span>
            <button
              className="team-library__toggle"
              onClick={() => setCollapsed(true)}
              title={t("canvas.collapseLibrary")}
              aria-label={t("canvas.collapseLibrary")}
            >
              &#x25C0;
            </button>
          </div>
          <input
            type="search"
            className="team-library__search"
            placeholder={t("canvas.searchTeams")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={t("canvas.searchTeams")}
          />
          <div className="team-library__list">
            {teams.length === 0 && (
              <p className="team-library__empty">
                {t("canvas.noTeamsYet")}
              </p>
            )}
            {teams.length > 0 && filteredTeams.length === 0 && (
              <p className="team-library__empty">{t("canvas.noTeamsFound")}</p>
            )}
            {filteredTeams.map((team) => (
              <LibraryTeamCard key={team._id} team={team} />
            ))}
          </div>
          <div
            ref={resizeHandleRef}
            className={`team-library__resize-handle ${isResizing ? "team-library__resize-handle--active" : ""}`}
            tabIndex={0}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize team library panel"
          />
        </>
      )}
    </aside>
  );
}
