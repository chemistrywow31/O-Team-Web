import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../stores/runStore";
import { LanguageSwitcher } from "./LanguageSwitcher";
import "./Sidebar.css";

/**
 * Sidebar navigation component.
 *
 * Renders icon-only nav links with ARIA labels for accessibility.
 * NavLink automatically sets aria-current="page" on the active route.
 * SVGs are marked aria-hidden since the links have descriptive aria-labels.
 * LanguageSwitcher is positioned at the bottom of the sidebar.
 */
export function Sidebar(): JSX.Element {
  const { t } = useTranslation();
  const activeRunCount = useRunStore((s) => s.dashboardRuns.length);

  return (
    <nav className="sidebar" aria-label="Main navigation">
      <NavLink
        to="/dashboard"
        className="sidebar-link"
        aria-label={t("sidebar.dashboard")}
        data-tooltip={t("sidebar.dashboard")}
      >
        {/* Activity-monitor style icon: three horizontal bars of varying widths */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="3" y="5" width="18" height="3" rx="1" />
          <rect x="3" y="11" width="13" height="3" rx="1" />
          <rect x="3" y="17" width="8" height="3" rx="1" />
        </svg>
        {activeRunCount > 0 && (
          <span className="sidebar__badge">{activeRunCount}</span>
        )}
      </NavLink>
      <NavLink
        to="/teams"
        className="sidebar-link"
        aria-label={t("sidebar.teams")}
        data-tooltip={t("sidebar.teams")}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </NavLink>
      <NavLink
        to="/canvas"
        className="sidebar-link"
        aria-label={t("sidebar.canvas")}
        data-tooltip={t("sidebar.canvas")}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
        </svg>
      </NavLink>
      <NavLink
        to="/chains"
        className="sidebar-link"
        aria-label={t("sidebar.chains")}
        data-tooltip={t("sidebar.chains")}
      >
        {/* Prompt chain icon: linked dots */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="5" cy="5" r="2.2" />
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="19" cy="19" r="2.2" />
          <line x1="6.6" y1="6.6" x2="10.4" y2="10.4" />
          <line x1="13.6" y1="13.6" x2="17.4" y2="17.4" />
        </svg>
      </NavLink>
      <NavLink
        to="/runs"
        className="sidebar-link"
        aria-label={t("sidebar.runs")}
        data-tooltip={t("sidebar.runs")}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      </NavLink>
      <NavLink
        to="/schedules"
        className="sidebar-link"
        aria-label={t("sidebar.schedules")}
        data-tooltip={t("sidebar.schedules")}
      >
        {/* Clock icon for scheduled runs */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15 14" />
        </svg>
      </NavLink>
      <LanguageSwitcher />
    </nav>
  );
}
