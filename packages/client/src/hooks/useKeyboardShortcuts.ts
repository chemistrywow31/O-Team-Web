import { useEffect } from "react";

/** A single keyboard shortcut definition. */
export interface Shortcut {
  /** The key to listen for, case-insensitive (e.g. "s", "Enter", ".") */
  key: string;
  /** Require Cmd (Mac) or Ctrl (others). Default: false. */
  meta?: boolean;
  /** Require Shift. Default: false. */
  shift?: boolean;
  /** i18n key describing what this shortcut does. */
  description: string;
  /** The callback to invoke when the shortcut fires. */
  action: () => void;
  /** Whether the shortcut is active. Defaults to true. */
  enabled?: boolean;
}

/**
 * Registers a list of keyboard shortcuts on the window.
 *
 * Shortcuts are suppressed when focus is inside an input, textarea,
 * or contenteditable element, so typing never accidentally fires them.
 *
 * The meta modifier maps to Cmd on Mac and Ctrl on all other platforms.
 */
export function useKeyboardShortcuts(shortcuts: Shortcut[]): void {
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      // Suppress shortcuts when the user is typing
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      for (const shortcut of shortcuts) {
        if (shortcut.enabled === false) continue;

        // Detect platform: Cmd on Mac, Ctrl everywhere else
        const isMac = navigator.platform.includes("Mac");
        const metaPressed = isMac ? e.metaKey : e.ctrlKey;

        const keyMatches = e.key.toLowerCase() === shortcut.key.toLowerCase();
        const metaMatches = shortcut.meta ? metaPressed : !metaPressed;
        const shiftMatches = shortcut.shift ? e.shiftKey : !e.shiftKey;

        if (keyMatches && metaMatches && shiftMatches) {
          e.preventDefault();
          shortcut.action();
          return;
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [shortcuts]);
}
