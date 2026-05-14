import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../stores/runStore";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";
import "./TopNav.css";

/**
 * TopNav — the new top horizontal navigation bar.
 *
 * Replaces the former icon-only left Sidebar with a clearer,
 * labeled 3-destination nav: Home / Workflow / Activity.
 * Right cluster: Command palette trigger (⌘K), language switcher.
 */
export function TopNav(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const activeRunCount = useRunStore((s) => s.dashboardRuns.length);

  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <header className="topnav" aria-label="Main navigation">
      <div className="topnav__brand" onClick={() => navigate("/")} role="button" tabIndex={0}>
        <span className="topnav__brand-mark" aria-hidden="true">O</span>
        <span className="topnav__brand-text">O-Team</span>
      </div>

      <nav className="topnav__links" aria-label="Primary">
        <NavLink to="/" end className="topnav__link" data-testid="nav-home">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2h-4v-7h-6v7H5a2 2 0 0 1-2-2V10z" />
          </svg>
          <span>{t("topnav.home")}</span>
        </NavLink>

        <NavLink to="/w" className={({ isActive }) => `topnav__link${isActive ? " topnav__link--active" : ""}`} data-testid="nav-workflow">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="6" height="6" rx="1" />
            <rect x="15" y="3" width="6" height="6" rx="1" />
            <rect x="9" y="15" width="6" height="6" rx="1" />
            <path d="M6 9v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9" />
          </svg>
          <span>{t("topnav.workflow")}</span>
        </NavLink>

        <NavLink to="/activity" className="topnav__link" data-testid="nav-activity">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
          <span>{t("topnav.activity")}</span>
          {activeRunCount > 0 && (
            <span className="topnav__badge" data-testid="topnav-active-badge">
              {activeRunCount}
            </span>
          )}
        </NavLink>
      </nav>

      <div className="topnav__right">
        <button
          className="topnav__palette"
          onClick={() => setPaletteOpen(true)}
          type="button"
          aria-label={t("topnav.search")}
          data-testid="palette-trigger"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span className="topnav__palette-text">{t("topnav.search")}</span>
          <kbd className="topnav__palette-kbd">⌘K</kbd>
        </button>
        <ThemeSwitcher />
        <LanguageSwitcher />
      </div>

      {paletteOpen && (
        <CommandPalette onClose={() => setPaletteOpen(false)} />
      )}
    </header>
  );
}

/** Minimal command palette (opens on ⌘K / Ctrl+K). */
function CommandPalette({ onClose }: { onClose: () => void }): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const commands: Array<{ id: string; label: string; hint: string; action: () => void }> = [
    { id: "new", label: t("palette.newWorkflow"), hint: t("palette.hintNew"), action: () => { navigate("/w"); onClose(); } },
    { id: "home", label: t("palette.goHome"), hint: "/", action: () => { navigate("/"); onClose(); } },
    { id: "activity", label: t("palette.goActivity"), hint: "/activity", action: () => { navigate("/activity"); onClose(); } },
    { id: "teams", label: t("palette.goTeams"), hint: "/teams", action: () => { navigate("/teams"); onClose(); } },
  ];

  const filtered = query.trim()
    ? commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()))
    : commands;

  return (
    <div className="palette" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="palette__panel" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          className="palette__input"
          placeholder={t("palette.placeholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="palette-input"
        />
        <div className="palette__list">
          {filtered.length === 0 && (
            <div className="palette__empty">{t("palette.empty")}</div>
          )}
          {filtered.map((c) => (
            <button
              key={c.id}
              className="palette__item"
              onClick={c.action}
              type="button"
              data-testid={`palette-item-${c.id}`}
            >
              <span className="palette__item-label">{c.label}</span>
              <span className="palette__item-hint">{c.hint}</span>
            </button>
          ))}
        </div>
        <div className="palette__footer">
          <span><kbd>↵</kbd> {t("palette.select")}</span>
          <span><kbd>Esc</kbd> {t("palette.close")}</span>
        </div>
      </div>
    </div>
  );
}
