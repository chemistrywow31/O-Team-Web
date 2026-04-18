import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { FileNode, WorkspaceChangeEvent } from "@o-team/shared";
import { fetchWorkspaceTree, fetchDirectoryTree } from "../../lib/workspace-api";
import { FileTree } from "./FileTree";
import type { FileSelection } from "./FileTree";
import { FilePreview } from "./FilePreview";
import { Skeleton } from "../ui/Skeleton";
import "./WorkspaceViewer.css";

/**
 * Props for the WorkspaceViewer component.
 *
 * Two exclusive modes:
 *  - Run workspace mode: provide runId (listens for live workspace change events)
 *  - Direct directory mode: provide directoryPath (static team file preview)
 */
export interface WorkspaceViewerProps {
  /** Run identifier for workspace API calls and event filtering (run workspace mode) */
  runId?: string;
  /** Absolute directory path to browse (direct directory mode, for team preview) */
  directoryPath?: string;
}

/**
 * WorkspaceViewer assembles a split-pane layout with FileTree (left) and FilePreview (right).
 *
 * In run workspace mode: fetches the workspace tree on mount and listens for
 * workspace:change CustomEvents to update the tree in real-time.
 *
 * In direct directory mode: fetches the directory tree on mount (no live updates).
 * File selection passes absolutePath to FilePreview.
 */
export function WorkspaceViewer({ runId, directoryPath }: WorkspaceViewerProps): JSX.Element {
  const { t } = useTranslation();
  const [tree, setTree] = useState<FileNode[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileSelection | null>(null);
  const [isTreeLoading, setIsTreeLoading] = useState(true);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deletedFile, setDeletedFile] = useState<string | null>(null);

  const isDirectoryMode = !runId && !!directoryPath;

  const loadTree = useCallback(async (): Promise<void> => {
    try {
      let data: FileNode[];
      if (directoryPath) {
        data = await fetchDirectoryTree(directoryPath);
      } else if (runId) {
        data = await fetchWorkspaceTree(runId);
      } else {
        data = [];
      }
      setTree(data);
      setTreeError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : t("workspace.failedToLoadTree");
      setTreeError(message);
    } finally {
      setIsTreeLoading(false);
    }
  }, [runId, directoryPath]);

  // Initial tree load
  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const handleSelectFile = useCallback((file: FileSelection): void => {
    setSelectedFile(file);
    setDeletedFile(null);
  }, []);

  // Listen for workspace:change CustomEvents dispatched by useRunSocket (run mode only)
  useEffect(() => {
    if (!runId) return;

    const handler = (e: Event): void => {
      const detail = (e as CustomEvent).detail as WorkspaceChangeEvent;
      if (detail.runId !== runId) return;

      if (detail.type === "add") {
        // Re-fetch full tree for new files
        void loadTree();
      } else if (detail.type === "unlink") {
        // Re-fetch tree; clear selection if deleted file was selected
        void loadTree();
        if (selectedFile && detail.path === selectedFile.path) {
          setSelectedFile(null);
          setDeletedFile(detail.path);
        }
      } else if (detail.type === "change") {
        // Auto-reload preview if the changed file is currently selected
        if (selectedFile && detail.path === selectedFile.path) {
          setRefreshKey((prev) => prev + 1);
        }
      }
    };

    window.addEventListener("workspace:change", handler);
    return () => window.removeEventListener("workspace:change", handler);
  }, [runId, selectedFile?.path, loadTree]);

  /**
   * Compute the absolute path for a selected file node.
   * In direct directory mode, join directoryPath + relative node path using
   * a simple string join (server-side paths use POSIX or native separators).
   * In run workspace mode, returns undefined (FilePreview uses runId).
   */
  const getAbsolutePath = (nodePath: string): string | undefined => {
    if (isDirectoryMode && directoryPath) {
      // Ensure there is exactly one separator between directory and relative path
      const base = directoryPath.endsWith("/") ? directoryPath : `${directoryPath}/`;
      return `${base}${nodePath}`;
    }
    return undefined;
  };

  return (
    <div className="workspace-viewer">
      <div className="workspace-viewer__tree">
        {isTreeLoading && (
          <div className="workspace-viewer__placeholder">
            <div style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ paddingLeft: 0 }}><Skeleton variant="text" width="60%" /></div>
              <div style={{ paddingLeft: 16 }}><Skeleton variant="text" width="50%" /></div>
              <div style={{ paddingLeft: 16 }}><Skeleton variant="text" width="40%" /></div>
              <div style={{ paddingLeft: 0 }}><Skeleton variant="text" width="55%" /></div>
              <div style={{ paddingLeft: 16 }}><Skeleton variant="text" width="45%" /></div>
            </div>
          </div>
        )}
        {treeError && (
          <div className="workspace-viewer__error">{treeError}</div>
        )}
        {!isTreeLoading && !treeError && tree.length === 0 && (
          <div className="workspace-viewer__placeholder">{t("workspace.noFiles")}</div>
        )}
        {!isTreeLoading && !treeError && tree.length > 0 && (
          <FileTree
            tree={tree}
            selectedPath={selectedFile?.path ?? null}
            onSelectFile={handleSelectFile}
          />
        )}
      </div>
      <div className="workspace-viewer__preview">
        {deletedFile && !selectedFile && (
          <div className="workspace-viewer__deleted">
            {t("workspace.fileDeleted")}
          </div>
        )}
        {selectedFile && isDirectoryMode && (
          <FilePreview
            key={`${selectedFile.path}-${refreshKey}`}
            absolutePath={getAbsolutePath(selectedFile.path)}
            fileName={selectedFile.name}
          />
        )}
        {selectedFile && !isDirectoryMode && runId && (
          <FilePreview
            key={`${selectedFile.path}-${refreshKey}`}
            runId={runId}
            filePath={selectedFile.path}
            fileName={selectedFile.name}
          />
        )}
        {!selectedFile && !deletedFile && (
          <div className="workspace-viewer__placeholder">
            {t("workspace.selectFile")}
          </div>
        )}
      </div>
    </div>
  );
}
