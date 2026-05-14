import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemeId =
  | "pinterest"
  | "spacex"
  | "wise"
  | "claude"
  | "playstation"
  | "binance"
  | "editorial";

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  tagline: string;
  swatches: [string, string, string];
}

/**
 * Theme metadata surfaced in the ThemeSwitcher UI.
 *
 * `swatches` render three small circles in the dropdown so the user sees
 * each theme's palette at a glance before committing.
 */
export const THEMES: ThemeMeta[] = [
  {
    id: "pinterest",
    label: "Pinterest",
    tagline: "Warm default",
    swatches: ["#ffffff", "#e60023", "#211922"],
  },
  {
    id: "spacex",
    label: "SpaceX",
    tagline: "Cinematic void",
    swatches: ["#000000", "#f0f0fa", "#1a1a1a"],
  },
  {
    id: "wise",
    label: "Wise",
    tagline: "Lime confidence",
    swatches: ["#f7f6f0", "#9fe870", "#0e0f0c"],
  },
  {
    id: "claude",
    label: "Claude",
    tagline: "Parchment salon",
    swatches: ["#f5f4ed", "#c96442", "#141413"],
  },
  {
    id: "playstation",
    label: "PlayStation",
    tagline: "Quiet authority",
    swatches: ["#ffffff", "#0070cc", "#000000"],
  },
  {
    id: "binance",
    label: "Binance",
    tagline: "Golden ledger",
    swatches: ["#ffffff", "#f0b90b", "#222126"],
  },
  {
    id: "editorial",
    label: "Editorial",
    tagline: "Ink on cream",
    swatches: ["#f3ecdc", "#8a1c1c", "#1a1613"],
  },
];

interface ThemeStore {
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
}

const THEME_IDS = new Set<string>(THEMES.map((t) => t.id));

/** Sync `<html data-theme="...">` so the CSS cascade picks up overrides. */
function applyTheme(id: ThemeId): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", id);
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      theme: "pinterest",
      setTheme: (id) => {
        applyTheme(id);
        set({ theme: id });
      },
    }),
    {
      name: "o-team.theme",
      onRehydrateStorage: () => (state) => {
        if (state && THEME_IDS.has(state.theme)) {
          applyTheme(state.theme);
        } else {
          applyTheme("pinterest");
        }
      },
    },
  ),
);

/** Initial-paint safety: set data-theme synchronously before React mounts. */
export function initializeTheme(): void {
  try {
    const raw = window.localStorage.getItem("o-team.theme");
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { theme?: string } };
      const id = parsed.state?.theme;
      if (id && THEME_IDS.has(id)) {
        applyTheme(id as ThemeId);
        return;
      }
    }
  } catch {
    /* swallow — persisted value missing or malformed, fall through */
  }
  applyTheme("pinterest");
}
