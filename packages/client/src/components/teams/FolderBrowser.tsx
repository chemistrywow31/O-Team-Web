import { useState, useEffect, useCallback } from "react";
import type { FsBrowseEntry } from "@o-team/shared";
import { fetchDirectories } from "../../lib/fs-api";
import "./FolderBrowser.css";

/** Props for the FolderBrowser component. */
export interface FolderBrowserProps {
  /** Called when user clicks a folder name to select it. Receives absolute path. */
  onSelect: (path: string) => void;
  /** Optional path to navigate to externally (e.g., when user types in text input). */
  navigateTo?: string;
}

/**
 * Interactive folder browser with breadcrumb navigation and expandable tree.
 *
 * Fetches directory listings lazily from the fs-browse API and allows
 * users to select a directory by clicking its name.
 */
export function FolderBrowser({ onSelect, navigateTo }: FolderBrowserProps): JSX.Element {
  const [rootPath, setRootPath] = useState<string>("");
  const [entries, setEntries] = useState<FsBrowseEntry[]>([]);
  const [expanded, setExpanded] = useState<Record<string, FsBrowseEntry[]>>({});
  const [expandedSet, setExpandedSet] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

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

  /** Recursive entry renderer. */
  const renderEntries = (items: FsBrowseEntry[], depth: number): JSX.Element[] => {
    const rows: JSX.Element[] = [];
    for (const entry of items) {
      const isExpanded = expandedSet.has(entry.path);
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

  return (
    <div className="folder-browser">
      {error && <div className="folder-browser__error">{error}</div>}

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

      <div className="folder-browser__tree">
        {isRootLoading && entries.length === 0 ? (
          <div className="folder-browser__loading">Loading...</div>
        ) : (
          renderEntries(entries, 0)
        )}
      </div>
    </div>
  );
}
