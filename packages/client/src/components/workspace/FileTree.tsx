import { useState, useCallback, useMemo } from "react";
import type { FileNode } from "@o-team/shared";
import "./FileTree.css";

/** Information passed to onSelectFile when a file is clicked. */
export interface FileSelection {
  path: string;
  name: string;
  size?: number;
}

/** Props for the FileTree component. */
export interface FileTreeProps {
  /** Recursive directory tree data */
  tree: FileNode[];
  /** Path of the currently selected file (for highlight) */
  selectedPath: string | null;
  /** Callback when a file is clicked */
  onSelectFile: (file: FileSelection) => void;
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
      >
        <span className="file-tree__icon">
          {isDirectory ? (isExpanded ? "\u25BE" : "\u25B8") : "\u2022"}
        </span>
        <span className="file-tree__name">{node.name}</span>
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
 */
export function FileTree({ tree, selectedPath, onSelectFile }: FileTreeProps): JSX.Element {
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

  const sortedTree = useMemo(() => sortNodes(tree), [tree]);

  return (
    <div className="file-tree" role="tree">
      {sortedTree.map((node) => (
        <FileTreeNode
          key={node.path}
          node={node}
          depth={0}
          selectedPath={selectedPath}
          expandedDirs={expandedDirs}
          onToggleDir={handleToggleDir}
          onSelectFile={onSelectFile}
        />
      ))}
    </div>
  );
}
