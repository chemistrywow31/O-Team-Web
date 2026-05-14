import { useState, useCallback, useMemo, useEffect } from "react";
import type { FileNode } from "@o-team/shared";
import "./FileTree.css";

/** Information passed to onSelectFile when a file is clicked. */
export interface FileSelection {
  path: string;
  name: string;
  size?: number;
}

/**
 * Friendly display + ordering hint for a top-level folder. Used by the
 * WorkspaceViewer to map opaque node-id directories (e.g. `JSPzPEyYk…`) onto
 * the run timeline ("Step 1 · 擷取重點"), and to sort them in execution order.
 */
export interface TopLevelLabel {
  /** Step ordinal (1-based) shown as a small badge before the label. */
  stepIndex: number;
  /** Human-readable name (e.g. node.label) shown instead of the raw id. */
  label: string;
}

/** Props for the FileTree component. */
export interface FileTreeProps {
  /** Recursive directory tree data */
  tree: FileNode[];
  /** Path of the currently selected file (for highlight) */
  selectedPath: string | null;
  /** Callback when a file is clicked */
  onSelectFile: (file: FileSelection) => void;
  /**
   * Optional friendly labels for top-level folders, keyed by folder basename
   * (which equals the run-node id). When provided:
   *   - top-level folders sort by `stepIndex` (instead of alphabetically),
   *   - each shows a numbered badge + node label instead of the raw id,
   *   - top-level folders without a matching key fall through to the default
   *     directory rendering.
   */
  topLevelLabels?: Record<string, TopLevelLabel>;
  /**
   * When set, the matching top-level folder (whose basename equals this id)
   * will be auto-expanded and visually highlighted as the "active" step.
   */
  activeTopLevelKey?: string | null;
  /**
   * Optional href builder for file leaves. When provided, each file row gets a
   * small "open in new tab" icon that links to this URL. Native cmd/ctrl-click
   * works because it's a real `<a target="_blank">`.
   */
  fileHref?: (file: FileSelection) => string;
  /** Tooltip / aria-label for the open-in-new-tab affordance. */
  openInNewTabLabel?: string;
}

/**
 * Sort nodes: directories first (alphabetical), then files (alphabetical).
 *
 * @param nodes - Array of FileNode to sort
 * @returns Sorted copy of the array
 */
function sortNodes(nodes: FileNode[]): FileNode[] {
  return [...nodes].sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === "directory" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/** Props for the recursive FileTreeNode sub-component. */
interface FileTreeNodeProps {
  node: FileNode;
  depth: number;
  selectedPath: string | null;
  expandedDirs: Set<string>;
  onToggleDir: (path: string) => void;
  onSelectFile: (file: FileSelection) => void;
  /** Step badge + label override for top-level folders (depth 0 only). */
  topLevelLabel?: TopLevelLabel;
  /** Whether this top-level folder represents the currently active step. */
  isActiveTopLevel?: boolean;
  /** Builds the href for the "open in new tab" affordance on file leaves. */
  fileHref?: (file: FileSelection) => string;
  /** Tooltip / aria-label for the open-in-new-tab affordance. */
  openInNewTabLabel?: string;
}

/**
 * Recursive tree node renderer.
 * Directories are expandable; files are clickable with selection highlight.
 */
function FileTreeNode({
  node,
  depth,
  selectedPath,
  expandedDirs,
  onToggleDir,
  onSelectFile,
  topLevelLabel,
  isActiveTopLevel,
  fileHref,
  openInNewTabLabel,
}: FileTreeNodeProps): JSX.Element {
  const isDirectory = node.type === "directory";
  const isExpanded = expandedDirs.has(node.path);
  const isSelected = !isDirectory && node.path === selectedPath;

  const handleClick = (): void => {
    if (isDirectory) {
      onToggleDir(node.path);
    } else {
      onSelectFile({
        path: node.path,
        name: node.name,
        size: node.size,
      });
    }
  };

  const classNames = [
    "file-tree__node",
    isDirectory ? "file-tree__node--directory" : "file-tree__node--file",
    isSelected ? "file-tree__node--selected" : "",
    topLevelLabel ? "file-tree__node--step" : "",
    isActiveTopLevel ? "file-tree__node--step-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div
        className={classNames}
        onClick={handleClick}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        role="treeitem"
        aria-expanded={isDirectory ? isExpanded : undefined}
        title={topLevelLabel ? node.name : undefined}
      >
        <span className="file-tree__icon">
          {isDirectory ? (isExpanded ? "\u25BE" : "\u25B8") : "\u2022"}
        </span>
        {topLevelLabel ? (
          <>
            <span className="file-tree__step-badge" aria-hidden="true">
              {topLevelLabel.stepIndex}
            </span>
            <span className="file-tree__name file-tree__name--step">
              {topLevelLabel.label}
            </span>
          </>
        ) : (
          <span className="file-tree__name">{node.name}</span>
        )}
        {!isDirectory && fileHref && (
          <a
            className="file-tree__open-new"
            href={fileHref({ path: node.path, name: node.name, size: node.size })}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={openInNewTabLabel}
            title={openInNewTabLabel}
            onClick={(e) => e.stopPropagation()}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M9 2h5v5M14 2L7 9M12 9v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {openInNewTabLabel && (
              <span className="file-tree__open-new-text">{openInNewTabLabel}</span>
            )}
          </a>
        )}
      </div>
      {isDirectory && isExpanded && node.children && (
        <div role="group">
          {sortNodes(node.children).map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedPath={selectedPath}
              expandedDirs={expandedDirs}
              onToggleDir={onToggleDir}
              onSelectFile={onSelectFile}
              fileHref={fileHref}
              openInNewTabLabel={openInNewTabLabel}
            />
          ))}
        </div>
      )}
    </>
  );
}

/**
 * FileTree renders a collapsible directory tree from FileNode[] data.
 * Clicking a file triggers onSelectFile callback with file path and metadata.
 * Directories expand/collapse on click. Selected file is visually highlighted.
 *
 * When `topLevelLabels` is supplied, the top-level entries are reordered by
 * `stepIndex` and rendered with a step badge + node label, integrating the
 * workspace view with the run-detail timeline. Top-level entries without a
 * matching label fall through to the regular sort and rendering.
 */
export function FileTree({
  tree,
  selectedPath,
  onSelectFile,
  topLevelLabels,
  activeTopLevelKey,
  fileHref,
  openInNewTabLabel,
}: FileTreeProps): JSX.Element {
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());

  const handleToggleDir = useCallback((path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  // Top-level sort: when labels are provided, order by stepIndex; otherwise
  // fall back to the directory-first alphabetical sort. Unlabeled top-level
  // entries are appended after labeled ones, in the default order.
  const sortedTree = useMemo(() => {
    if (!topLevelLabels) return sortNodes(tree);
    const labeled: FileNode[] = [];
    const unlabeled: FileNode[] = [];
    for (const node of tree) {
      if (topLevelLabels[node.name]) {
        labeled.push(node);
      } else {
        unlabeled.push(node);
      }
    }
    labeled.sort(
      (a, b) =>
        (topLevelLabels[a.name]?.stepIndex ?? 0) -
        (topLevelLabels[b.name]?.stepIndex ?? 0),
    );
    return [...labeled, ...sortNodes(unlabeled)];
  }, [tree, topLevelLabels]);

  // Auto-expand the top-level folder of the active step so its files are
  // visible without manual clicks. Re-fires whenever the active step changes.
  useEffect(() => {
    if (!activeTopLevelKey) return;
    const match = tree.find((n) => n.name === activeTopLevelKey);
    if (!match) return;
    setExpandedDirs((prev) => {
      if (prev.has(match.path)) return prev;
      const next = new Set(prev);
      next.add(match.path);
      return next;
    });
  }, [activeTopLevelKey, tree]);

  return (
    <div className="file-tree" role="tree">
      {sortedTree.map((node) => {
        const label = topLevelLabels?.[node.name];
        const isActive = !!activeTopLevelKey && activeTopLevelKey === node.name;
        return (
          <FileTreeNode
            key={node.path}
            node={node}
            depth={0}
            selectedPath={selectedPath}
            expandedDirs={expandedDirs}
            onToggleDir={handleToggleDir}
            onSelectFile={onSelectFile}
            topLevelLabel={label}
            isActiveTopLevel={isActive}
            fileHref={fileHref}
            openInNewTabLabel={openInNewTabLabel}
          />
        );
      })}
    </div>
  );
}
