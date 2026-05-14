import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { FsBrowseEntry } from "@o-team/shared";
import { fetchDirectories } from "../../lib/fs-api";
import "./FolderBrowser.css";

/** Props for the FolderBrowser component. */
export interface FolderBrowserProps {
  /** Called when user clicks a folder name to select it. Receives absolute path. */
  onSelect: (path: string) => void;
  /** Optional path to navigate to externally (e.g., when user types in text input). */
  navigateTo?: string;
  /** Recently opened folder paths (most-recent-first) to render as quick-access buttons. */
  recentFolders?: string[];
  /** Called when the user removes an entry from the recent-folders row. */
  onRemoveRecent?: (path: string) => void;
}

/**
 * Interactive folder browser with breadcrumb navigation and expandable tree.
 *
 * Fetches directory listings lazily from the fs-browse API and allows
 * users to select a directory by clicking its name. Supports a client-side
 * name filter that narrows the currently-listed entries, and a recent-folders
 * row (controlled via props) for one-click navigation back to prior selections.
 */
export function FolderBrowser({
  onSelect,
  navigateTo,
  recentFolders,
  onRemoveRecent,
}: FolderBrowserProps): JSX.Element {
  const { t } = useTranslation();
  const [rootPath, setRootPath] = useState<string>("");
  const [entries, setEntries] = useState<FsBrowseEntry[]>([]);
  const [expanded, setExpanded] = useState<Record<string, FsBrowseEntry[]>>({});
  const [expandedSet, setExpandedSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("");

  /** Load a directory listing and set it as the root. */
  const loadRoot = useCallback(async (dirPath?: string): Promise<void> => {
    const loadKey = dirPath || "__root__";
    setLoading((prev) => ({ ...prev, [loadKey]: true }));
    try {
      const res = await fetchDirectories(dirPath);
      setRootPath(res.currentPath);
      setEntries(res.entries);
      setExpanded({});
      setExpandedSet(new Set());
      setError(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load directory";
      setError(message);
    } finally {
      setLoading((prev) => {
        const next = { ...prev };
        delete next[loadKey];
        return next;
      });
    }
  }, []);

  /** Initial load -- fetch home directory. */
  useEffect(() => {
    void loadRoot();
  }, [loadRoot]);

  /** Navigate when navigateTo prop changes. */
  useEffect(() => {
    if (navigateTo && navigateTo !== rootPath) {
      void loadRoot(navigateTo);
    }
  }, [navigateTo]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Toggle expand/collapse for a folder entry. */
  const handleToggle = useCallback(
    async (entry: FsBrowseEntry): Promise<void> => {
      if (expandedSet.has(entry.path)) {
        // Collapse
        setExpandedSet((prev) => {
          const next = new Set(prev);
          next.delete(entry.path);
          return next;
        });
        return;
      }

      // If already cached, just expand
      if (expanded[entry.path]) {
        setExpandedSet((prev) => new Set(prev).add(entry.path));
        return;
      }

      // Fetch children
      setLoading((prev) => ({ ...prev, [entry.path]: true }));
      try {
        const res = await fetchDirectories(entry.path);
        setExpanded((prev) => ({ ...prev, [entry.path]: res.entries }));
        setExpandedSet((prev) => new Set(prev).add(entry.path));
        setError(null);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to load directory";
        setError(message);
      } finally {
        setLoading((prev) => {
          const next = { ...prev };
          delete next[entry.path];
          return next;
        });
      }
    },
    [expanded, expandedSet]
  );

  /** Handle breadcrumb segment click. */
  const handleBreadcrumbClick = useCallback(
    (segmentPath: string): void => {
      void loadRoot(segmentPath);
    },
    [loadRoot]
  );

  /** Parse rootPath into breadcrumb segments. */
  const getBreadcrumbs = (): { label: string; path: string }[] => {
    if (!rootPath) return [];
    const segments = rootPath.split("/").filter(Boolean);
    const crumbs: { label: string; path: string }[] = [{ label: "/", path: "/" }];
    for (let i = 0; i < segments.length; i++) {
      crumbs.push({
        label: segments[i],
        path: "/" + segments.slice(0, i + 1).join("/"),
      });
    }
    return crumbs;
  };

  /**
   * Hierarchical filter. When the filter query is non-empty, walk the entire
   * loaded tree (top-level `entries` + any fetched children in `expanded`) and
   * return two sets:
   *  - `visible`: every entry that should remain rendered (either a direct name
   *    match, or an ancestor of a matching descendant).
   *  - `autoExpand`: ancestors that must be expanded to reveal their matching
   *    descendants, regardless of the user's manual expand state.
   */
  const { filterActive, visibleSet, autoExpandSet, filterHasMatch } = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const visible = new Set<string>();
    const auto = new Set<string>();
    if (!q) {
      return {
        filterActive: false,
        visibleSet: visible,
        autoExpandSet: auto,
        filterHasMatch: true,
      };
    }

    const walk = (items: FsBrowseEntry[], ancestors: readonly string[]): boolean => {
      let anyMatched = false;
      for (const item of items) {
        const selfMatch = item.name.toLowerCase().includes(q);
        const children = expanded[item.path];
        let descendantMatch = false;
        if (children && children.length > 0) {
          descendantMatch = walk(children, [...ancestors, item.path]);
          if (descendantMatch) auto.add(item.path);
        }
        if (selfMatch || descendantMatch) {
          visible.add(item.path);
          for (const a of ancestors) {
            visible.add(a);
            auto.add(a);
          }
          anyMatched = true;
        }
      }
      return anyMatched;
    };

    const matched = walk(entries, []);
    return {
      filterActive: true,
      visibleSet: visible,
      autoExpandSet: auto,
      filterHasMatch: matched,
    };
  }, [entries, expanded, filter]);

  /** Recursive entry renderer. Honors the filter's visible + auto-expand sets. */
  const renderEntries = (items: FsBrowseEntry[], depth: number): JSX.Element[] => {
    const rows: JSX.Element[] = [];
    for (const entry of items) {
      if (filterActive && !visibleSet.has(entry.path)) continue;
      const isExpanded =
        expandedSet.has(entry.path) ||
        (filterActive && autoExpandSet.has(entry.path));
      const isLoading = loading[entry.path] === true;

      rows.push(
        <div
          key={entry.path}
          className="folder-browser__row"
          style={{ paddingLeft: `${depth * 20}px` }}
        >
          {entry.hasChildren ? (
            <button
              className={`folder-browser__chevron${isExpanded ? " folder-browser__chevron--expanded" : ""}`}
              onClick={() => void handleToggle(entry)}
              aria-label={isExpanded ? `Collapse ${entry.name}` : `Expand ${entry.name}`}
            >
              {"\u25B6"}
            </button>
          ) : (
            <span className="folder-browser__chevron-placeholder" />
          )}
          <span className="folder-browser__icon">{"\uD83D\uDCC1"}</span>
          <button
            className="folder-browser__name"
            onClick={() => onSelect(entry.path)}
          >
            {entry.name}
          </button>
        </div>
      );

      if (isExpanded) {
        const children = expanded[entry.path];
        if (isLoading) {
          rows.push(
            <div
              key={`${entry.path}-loading`}
              className="folder-browser__loading"
              style={{ paddingLeft: `${(depth + 1) * 20}px` }}
            >
              Loading...
            </div>
          );
        } else if (children && children.length === 0) {
          rows.push(
            <div
              key={`${entry.path}-empty`}
              className="folder-browser__empty"
              style={{ paddingLeft: `${(depth + 1) * 20}px` }}
            >
              No subdirectories
            </div>
          );
        } else if (children) {
          rows.push(...renderEntries(children, depth + 1));
        }
      }
    }
    return rows;
  };

  const breadcrumbs = getBreadcrumbs();
  const isRootLoading = loading["__root__"] === true || Object.keys(loading).length > 0 && entries.length === 0 && !error;
  const hasRecent = (recentFolders?.length ?? 0) > 0;

  return (
    <div className="folder-browser">
      {error && <div className="folder-browser__error">{error}</div>}

      {hasRecent && (
        <div className="folder-browser__recent" aria-label={t("teams.recentFolders")}>
          <span className="folder-browser__recent-label">{t("teams.recentFolders")}</span>
          <div className="folder-browser__recent-chips">
            {recentFolders!.map((p) => {
              const name = p.split("/").filter(Boolean).pop() || p;
              return (
                <span key={p} className="folder-browser__recent-chip">
                  <button
                    type="button"
                    className="folder-browser__recent-chip-open"
                    onClick={() => {
                      onSelect(p);
                      void loadRoot(p);
                    }}
                    title={p}
                  >
                    {name}
                  </button>
                  {onRemoveRecent && (
                    <button
                      type="button"
                      className="folder-browser__recent-chip-remove"
                      onClick={() => onRemoveRecent(p)}
                      aria-label={t("teams.removeRecentFolder", { path: p })}
                    >
                      {"\u00D7"}
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {breadcrumbs.length > 0 && (
        <div className="folder-browser__breadcrumb-bar">
          {breadcrumbs.map((crumb, i) => (
            <span key={crumb.path}>
              {i > 0 && <span className="folder-browser__breadcrumb-sep">/</span>}
              <button
                className={`folder-browser__breadcrumb${i === breadcrumbs.length - 1 ? " folder-browser__breadcrumb--active" : ""}`}
                onClick={() => handleBreadcrumbClick(crumb.path)}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="folder-browser__filter-row">
        <input
          type="text"
          className="folder-browser__filter"
          placeholder={t("teams.filterFolders")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label={t("teams.filterFolders")}
        />
        {filter && (
          <button
            type="button"
            className="folder-browser__filter-clear"
            onClick={() => setFilter("")}
            aria-label={t("teams.clearFilter")}
          >
            {"\u00D7"}
          </button>
        )}
      </div>

      <div className="folder-browser__tree">
        {isRootLoading && entries.length === 0 ? (
          <div className="folder-browser__loading">Loading...</div>
        ) : filterActive && !filterHasMatch ? (
          <div className="folder-browser__empty">{t("teams.noFolderMatches")}</div>
        ) : (
          renderEntries(entries, 0)
        )}
      </div>
    </div>
  );
}
