import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamStore } from "../../stores/teamStore";
import { TeamUploadDialog } from "../teams/TeamUploadDialog";
import "./NodeLibraryPanel.css";

/** Drag payload MIME for a Prompt Step. */
export const PROMPT_DRAG_MIME = "application/oteam-prompt";
/** Drag payload MIME for a Team node (existing). */
export const TEAM_DRAG_MIME = "application/oteam-team";

type LibraryTab = "team" | "prompt";

/**
 * NodeLibraryPanel — the new collapsible left panel for the Workflow page.
 *
 * Supports two node kinds that can be dragged onto the canvas and interleaved:
 *   - Team: invokes an imported A-Team folder
 *   - Prompt: a pure-prompt step (no team backing)
 *
 * Collapsed-by-default to preserve canvas real estate.
 */
export function NodeLibraryPanel(): JSX.Element {
  const { t } = useTranslation();
  const teams = useTeamStore((s) => s.teams);
  const fetchTeams = useTeamStore((s) => s.fetchTeams);
  const deleteTeam = useTeamStore((s) => s.deleteTeam);
  const [collapsed, setCollapsed] = useState(true);
  const [tab, setTab] = useState<LibraryTab>("team");
  const [search, setSearch] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  useEffect(() => {
    if (teams.length === 0) void fetchTeams();
  }, [teams.length, fetchTeams]);

  const filteredTeams = teams.filter((team) => {
    const q = search.toLowerCase();
    return (
      team.name.toLowerCase().includes(q) || team.slug.toLowerCase().includes(q)
    );
  });

  const promptPresets = [
    { id: "summarize", label: t("workflow.promptPresetSummarize"), prompt: "Summarize the upstream output in 3 bullet points." },
    { id: "extract", label: t("workflow.promptPresetExtract"), prompt: "Extract the key facts and format them as JSON." },
    { id: "transform", label: t("workflow.promptPresetTransform"), prompt: "Rewrite the upstream output in a friendly, concise tone." },
    { id: "custom", label: t("workflow.promptPresetCustom"), prompt: "" },
  ];

  const filteredPrompts = promptPresets.filter((p) =>
    p.label.toLowerCase().includes(search.toLowerCase()),
  );

  const handleTeamDragStart = (
    event: React.DragEvent<HTMLDivElement>,
    team: { _id: string; slug: string; name: string; source: string },
  ): void => {
    const data = JSON.stringify({
      teamId: team._id,
      teamSlug: team.slug,
      teamName: team.name,
    });
    event.dataTransfer.setData(TEAM_DRAG_MIME, data);
    event.dataTransfer.setData("text/plain", data);
    event.dataTransfer.effectAllowed = "move";
  };

  const handleDeleteTeam = async (
    event: React.MouseEvent<HTMLButtonElement>,
    team: { _id: string; name: string },
  ): Promise<void> => {
    event.stopPropagation();
    event.preventDefault();
    const message = t("teams.areYouSure");
    if (!window.confirm(`${team.name}\n\n${message}`)) return;
    try {
      await deleteTeam(team._id);
    } catch {
      /* store surfaces the error; swallow here to keep button responsive */
    }
  };

  const handlePromptDragStart = (
    event: React.DragEvent<HTMLDivElement>,
    preset: { id: string; label: string; prompt: string },
  ): void => {
    const data = JSON.stringify({
      presetId: preset.id,
      label: preset.label,
      prompt: preset.prompt,
    });
    event.dataTransfer.setData(PROMPT_DRAG_MIME, data);
    event.dataTransfer.setData("text/plain", data);
    event.dataTransfer.effectAllowed = "move";
  };

  if (collapsed) {
    return (
      <>
        <aside className="node-library node-library--collapsed" data-testid="node-library-panel">
          <button
            className="node-library__rail-btn"
            onClick={() => setCollapsed(false)}
            aria-label={t("canvas.expandLibrary")}
            title={t("canvas.expandLibrary")}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span className="node-library__rail-label">{t("workflow.addNode")}</span>
          </button>
        </aside>
        <TeamUploadDialog isOpen={uploadOpen} onClose={() => setUploadOpen(false)} />
      </>
    );
  }

  return (
    <>
    <aside
      className="node-library"
      data-testid="node-library-panel"
      style={{ width: 260 }}
    >
      <div className="node-library__header">
        <span className="node-library__title">{t("workflow.libraryTitle")}</span>
        <div className="node-library__header-actions">
          <button
            className="node-library__import-btn"
            onClick={() => setUploadOpen(true)}
            aria-label={t("teams.importTeam")}
            title={t("teams.importTeam")}
            data-testid="library-import-btn"
            type="button"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="8" y1="3" x2="8" y2="13" />
              <line x1="3" y1="8" x2="13" y2="8" />
            </svg>
          </button>
          <button
            className="node-library__collapse-btn"
            onClick={() => setCollapsed(true)}
            aria-label={t("canvas.collapseLibrary")}
            title={t("canvas.collapseLibrary")}
          >
            &times;
          </button>
        </div>
      </div>

      <div className="node-library__tabs">
        <button
          className={`node-library__tab${tab === "team" ? " node-library__tab--active" : ""}`}
          onClick={() => setTab("team")}
          type="button"
          data-testid="library-tab-team"
        >
          {t("workflow.tabTeam")}
        </button>
        <button
          className={`node-library__tab${tab === "prompt" ? " node-library__tab--active" : ""}`}
          onClick={() => setTab("prompt")}
          type="button"
          data-testid="library-tab-prompt"
        >
          {t("workflow.tabPrompt")}
        </button>
      </div>

      <input
        type="search"
        className="node-library__search"
        placeholder={t("workflow.searchNodes")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="node-library__list">
        {tab === "team" && teams.length === 0 && (
          <p className="node-library__empty">{t("canvas.noTeamsYet")}</p>
        )}
        {tab === "team" && teams.length > 0 && filteredTeams.length === 0 && (
          <p className="node-library__empty">{t("canvas.noTeamsFound")}</p>
        )}
        {tab === "team" &&
          filteredTeams.map((team) => (
            <div
              key={team._id}
              className="node-library__item node-library__item--team"
              draggable
              onDragStart={(e) => handleTeamDragStart(e, team)}
              data-testid={`library-team-${team.slug}`}
            >
              <span className="node-library__avatar">
                {team.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="node-library__item-body">
                <div className="node-library__item-name">{team.name}</div>
                <div className="node-library__item-meta">
                  {t("teams.agentCount", { count: team.agentCount })}
                </div>
              </div>
              <button
                type="button"
                className="node-library__delete-btn"
                onClick={(e) => void handleDeleteTeam(e, team)}
                onPointerDown={(e) => e.stopPropagation()}
                draggable={false}
                aria-label={t("teams.deleteTeam")}
                title={t("teams.deleteTeam")}
                data-testid={`library-team-delete-${team.slug}`}
              >
                &times;
              </button>
            </div>
          ))}

        {tab === "prompt" &&
          filteredPrompts.map((preset) => (
            <div
              key={preset.id}
              className="node-library__item node-library__item--prompt"
              draggable
              onDragStart={(e) => handlePromptDragStart(e, preset)}
              data-testid={`library-prompt-${preset.id}`}
            >
              <span className="node-library__prompt-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M2 4h12M2 8h8M2 12h10" />
                </svg>
              </span>
              <div className="node-library__item-body">
                <div className="node-library__item-name">{preset.label}</div>
                <div className="node-library__item-meta">
                  {preset.prompt ? preset.prompt.slice(0, 40) + "…" : t("workflow.promptPresetCustomHint")}
                </div>
              </div>
            </div>
          ))}
      </div>

      <div className="node-library__hint">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8l4-4 4 4M8 4v8" />
        </svg>
        {t("workflow.dragHint")}
      </div>
    </aside>
    <TeamUploadDialog isOpen={uploadOpen} onClose={() => setUploadOpen(false)} />
    </>
  );
}
