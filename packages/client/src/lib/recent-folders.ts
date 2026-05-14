/**
 * localStorage-backed recent-folders list for the local-folder picker.
 *
 * The list is kept most-recent-first, deduplicated by exact path, and capped at
 * {@link RECENT_FOLDERS_LIMIT} entries. Corrupt payloads are treated as empty
 * so a bad storage value never breaks the UI.
 */

export const RECENT_FOLDERS_KEY = "oteam:recent-folders";
export const RECENT_FOLDERS_LIMIT = 8;

/** Read the raw list from localStorage, filtering out any non-string items. */
export function getRecentFolders(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_FOLDERS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

/** Replace the stored list. */
function writeRecentFolders(list: string[]): void {
  try {
    localStorage.setItem(RECENT_FOLDERS_KEY, JSON.stringify(list));
  } catch {
    // localStorage may be unavailable (Safari private mode, quota) — ignore.
  }
}

/**
 * Move {@link folderPath} to the front of the list (deduplicated), trimmed.
 * Empty or whitespace-only inputs are ignored.
 */
export function addRecentFolder(folderPath: string): void {
  const trimmed = folderPath.trim();
  if (!trimmed) return;

  const current = getRecentFolders();
  const next = [trimmed, ...current.filter((p) => p !== trimmed)].slice(
    0,
    RECENT_FOLDERS_LIMIT,
  );
  writeRecentFolders(next);
}

/** Remove a specific path from the list. No-op if not present. */
export function removeRecentFolder(folderPath: string): void {
  const current = getRecentFolders();
  const next = current.filter((p) => p !== folderPath);
  if (next.length === current.length) return;
  writeRecentFolders(next);
}

/** Remove the entire list from storage. */
export function clearRecentFolders(): void {
  try {
    localStorage.removeItem(RECENT_FOLDERS_KEY);
  } catch {
    // ignore
  }
}
