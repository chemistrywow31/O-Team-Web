import { useEffect, useRef, useState } from "react";
import { useThemeStore, THEMES, type ThemeId } from "../stores/themeStore";
import "./ThemeSwitcher.css";

/**
 * Compact theme picker for the TopNav.
 *
 * Renders a palette-circle button that opens a dropdown list of all themes,
 * each with a three-swatch preview and a short tagline. Selecting a theme
 * flips `<html data-theme="...">` immediately and persists the choice.
 */
export function ThemeSwitcher(): JSX.Element {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent): void => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const active = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  const handlePick = (id: ThemeId): void => {
    setTheme(id);
    setOpen(false);
  };

  return (
    <div className="theme-switcher" ref={wrapRef}>
      <button
        type="button"
        className="theme-switcher__trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Theme: ${active.label}`}
        data-testid="theme-switcher-trigger"
      >
        <span className="theme-switcher__swatches" aria-hidden="true">
          {active.swatches.map((c, i) => (
            <span key={i} className="theme-switcher__swatch" style={{ background: c }} />
          ))}
        </span>
        <span className="theme-switcher__label">{active.label}</span>
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <ul className="theme-switcher__menu" role="listbox" aria-label="Theme options">
          {THEMES.map((t) => {
            const isActive = t.id === theme;
            return (
              <li key={t.id} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`theme-switcher__option${isActive ? " theme-switcher__option--active" : ""}`}
                  onClick={() => handlePick(t.id)}
                  data-testid={`theme-option-${t.id}`}
                >
                  <span className="theme-switcher__swatches" aria-hidden="true">
                    {t.swatches.map((c, i) => (
                      <span key={i} className="theme-switcher__swatch" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="theme-switcher__option-meta">
                    <span className="theme-switcher__option-label">{t.label}</span>
                    <span className="theme-switcher__option-tagline">{t.tagline}</span>
                  </span>
                  {isActive && (
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
