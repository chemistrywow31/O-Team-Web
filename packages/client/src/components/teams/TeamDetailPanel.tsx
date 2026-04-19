import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import Markdown from "react-markdown";
import { useTeamStore } from "../../stores/teamStore";
import "./TeamDetailPanel.css";

/** Color mapping for source badges in the detail panel. */
const SOURCE_LABELS: Record<string, string> = {
  zip: "ZIP",
  git: "GIT",
  local: "LOCAL",
};

/**
 * Format a Date-like value to a human-readable string.
 *
 * @param date - Date or date string to format
 * @returns Formatted date string
 */
function formatDate(date: Date | string, locale: string): string {
  return new Date(date).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Truncate a path string for display.
 *
 * @param path - File system path
 * @param maxLen - Maximum display length
 * @returns Truncated path
 */
function truncatePath(path: string, maxLen: number): string {
  if (path.length <= maxLen) return path;
  return "..." + path.slice(path.length - maxLen + 3);
}

/**
 * TeamDetailPanel is a right slide-in panel showing team details.
 *
 * Displays team metadata, renders CLAUDE.md content as markdown,
 * and provides a delete button with confirmation step.
 */
export function TeamDetailPanel(): JSX.Element | null {
  const { t, i18n } = useTranslation();
  const selectedTeam = useTeamStore((s) => s.selectedTeam);
  const selectedTeamId = useTeamStore((s) => s.selectedTeamId);
  const selectTeam = useTeamStore((s) => s.selectTeam);
  const deleteTeam = useTeamStore((s) => s.deleteTeam);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  /** Reset delete confirmation when team changes. */
  useEffect(() => {
    setIsConfirmingDelete(false);
  }, [selectedTeamId]);

  /** Close the panel by clearing selection. */
  const handleClose = useCallback((): void => {
    void selectTeam(null);
  }, [selectTeam]);

  /** Close on Escape key. */
  useEffect(() => {
    if (!selectedTeam) return;

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") handleClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedTeam, handleClose]);

  /** Handle confirmed delete action. */
  const handleConfirmDelete = useCallback(async (): Promise<void> => {
    if (!selectedTeamId) return;
    await deleteTeam(selectedTeamId);
  }, [selectedTeamId, deleteTeam]);

  if (!selectedTeam) return null;

  return (
    <>
      <div className="detail-backdrop" onClick={handleClose} />
      <aside className="detail-panel">
        <div className="detail-panel__header">
          <h2 className="detail-panel__name">{selectedTeam.name}</h2>
          <button
            className="detail-panel__close"
            onClick={handleClose}
            aria-label={t("common.close")}
          >
            &times;
          </button>
        </div>

        <div className="detail-panel__meta">
          <span
            className={`detail-panel__source detail-panel__source--${selectedTeam.source}`}
          >
            {SOURCE_LABELS[selectedTeam.source] ?? selectedTeam.source}
          </span>
          <span className="detail-panel__agents">
            {t("teams.agentCount", { count: selectedTeam.agentCount })}
          </span>
          {selectedTeam.entrySkill ? (
            <span
              className="detail-panel__entry-skill"
              title={t("teams.entrySkillTitle") ?? ""}
            >
              /{selectedTeam.entrySkill}
            </span>
          ) : (
            <span className="detail-panel__entry-skill detail-panel__entry-skill--plain">
              {t("teams.plainPrompt")}
            </span>
          )}
        </div>

        <div className="detail-panel__info">
          <div className="detail-panel__info-row">
            <span className="detail-panel__info-label">{t("teams.created")}</span>
            <span className="detail-panel__info-value">
              {formatDate(selectedTeam.createdAt, i18n.language)}
            </span>
          </div>
          <div className="detail-panel__info-row">
            <span className="detail-panel__info-label">{t("teams.path")}</span>
            <span className="detail-panel__info-value detail-panel__info-value--mono">
              {truncatePath(selectedTeam.fsPath, 40)}
            </span>
          </div>
        </div>

        <div className="detail-panel__divider" />

        <div className="detail-panel__markdown">
          <Markdown>{selectedTeam.claudeMdFull}</Markdown>
        </div>

        <div className="detail-panel__footer">
          {isConfirmingDelete ? (
            <div className="detail-panel__confirm">
              <span className="detail-panel__confirm-text">{t("teams.areYouSure")}</span>
              <button
                className="detail-panel__confirm-btn"
                onClick={() => void handleConfirmDelete()}
              >
                {t("teams.confirmDelete")}
              </button>
              <button
                className="detail-panel__cancel-btn"
                onClick={() => setIsConfirmingDelete(false)}
              >
                {t("common.cancel")}
              </button>
            </div>
          ) : (
            <button
              className="detail-panel__delete-btn"
              onClick={() => setIsConfirmingDelete(true)}
            >
              {t("teams.deleteTeam")}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
