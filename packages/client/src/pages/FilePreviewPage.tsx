import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Run, RunNode, WorkspaceFileResponse } from "@o-team/shared";
import { fetchWorkspaceFile } from "../lib/workspace-api";
import { fetchRun, updateNodeOutput } from "../lib/runs-api";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";
import { MarkdownRenderer } from "../components/workspace/renderers/MarkdownRenderer";
import { CodeRenderer, extensionToLanguage } from "../components/workspace/renderers/CodeRenderer";
import { TextRenderer } from "../components/workspace/renderers/TextRenderer";
import { BinaryRenderer, formatBytes } from "../components/workspace/renderers/BinaryRenderer";
import { PdfRenderer } from "../components/workspace/renderers/PdfRenderer";
import { ImageRenderer } from "../components/workspace/renderers/ImageRenderer";
import { HtmlRenderer } from "../components/workspace/renderers/HtmlRenderer";
import { CsvRenderer } from "../components/workspace/renderers/CsvRenderer";
import "./FilePreviewPage.css";

type RendererType =
  | "markdown"
  | "code"
  | "text"
  | "binary"
  | "pdf"
  | "image"
  | "html"
  | "csv";

const RENDERER_MAP: Record<string, RendererType> = {
  md: "markdown",
  ts: "code", tsx: "code", js: "code", jsx: "code",
  py: "code", go: "code", rs: "code", sh: "code",
  yaml: "code", yml: "code", json: "code", xml: "code",
  toml: "code", css: "code", sql: "code", rb: "code",
  java: "code", c: "code", cpp: "code", h: "code", hpp: "code",
  txt: "text", log: "text", env: "text",
  pdf: "pdf",
  png: "image", jpg: "image", jpeg: "image",
  gif: "image", webp: "image", svg: "image",
  html: "html", htm: "html",
  csv: "csv",
};

function getExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot === -1 || lastDot === fileName.length - 1) return "";
  return fileName.slice(lastDot + 1).toLowerCase();
}

function getRendererType(fileName: string, encoding: "utf8" | "base64"): RendererType {
  const ext = getExtension(fileName);
  const mapped = RENDERER_MAP[ext];
  if (mapped) return mapped;
  return encoding === "utf8" ? "text" : "binary";
}

function downloadFile(data: WorkspaceFileResponse, fileName: string): void {
  let blob: Blob;
  if (data.encoding === "base64") {
    const binary = atob(data.content);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    blob = new Blob([bytes], { type: data.mimeType || "application/octet-stream" });
  } else {
    blob = new Blob([data.content], {
      type: data.mimeType || "text/plain;charset=utf-8",
    });
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Detect whether `filePath` is the canonical output.md of a node in `run`.
 *
 * Workspace layout: each node writes its output to
 *   `<nodeId>/<runId>/output.md`
 * relative to the run's workspace root. We treat this as the editable contract
 * between nodes — when a node is paused for review, editing this file changes
 * what the next node receives.
 *
 * Returns the matching node when the path points at a paused node's output;
 * null otherwise (so the page falls back to view-only mode).
 */
function findPausedOutputNode(
  filePath: string,
  runId: string,
  run: Run | null,
): RunNode | null {
  if (!run) return null;
  const parts = filePath.split("/");
  if (parts.length !== 3) return null;
  if (parts[1] !== runId || parts[2] !== "output.md") return null;
  const node = (run.nodes as RunNode[]).find((n) => n.id === parts[0]);
  if (!node) return null;
  if (node.state !== "PAUSED_FOR_REVIEW") return null;
  return node;
}

/**
 * FilePreviewPage — full-window viewer for a single workspace file.
 *
 * Route: /preview/run/:runId/*  (the splat captures the relative file path,
 * including any forward slashes, so nested workspace files round-trip through
 * the URL untouched).
 *
 * Edit mode is intentionally scoped: the textarea + Save / Save & Approve
 * buttons only appear for the output.md of a node currently in
 * PAUSED_FOR_REVIEW. Editing arbitrary archived files would be a no-op
 * (downstream nodes have already consumed their inputs), so we don't expose
 * it. The file IS the contract between nodes — that's what we let the user
 * touch.
 */
export function FilePreviewPage(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams<{ runId: string; "*": string }>();
  const runId = params.runId ?? "";
  const filePath = params["*"] ?? "";
  const fileName = useMemo(() => {
    const idx = filePath.lastIndexOf("/");
    return idx === -1 ? filePath : filePath.slice(idx + 1);
  }, [filePath]);

  const [data, setData] = useState<WorkspaceFileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit state (only meaningful when the file is a paused node's output.md)
  const [run, setRun] = useState<Run | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [savingMode, setSavingMode] = useState<null | "save" | "approve">(null);

  // Sync browser tab title with file name so multiple preview tabs are scannable.
  useEffect(() => {
    if (!fileName) return;
    const prev = document.title;
    document.title = `${fileName} · ${runId}`;
    return () => {
      document.title = prev;
    };
  }, [fileName, runId]);

  const loadFile = useCallback(async (): Promise<void> => {
    if (!runId || !filePath) {
      setError(t("workspace.failedToLoadFile"));
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    setData(null);
    try {
      const response = await fetchWorkspaceFile(runId, filePath);
      setData(response);
      setEditValue(response.encoding === "utf8" ? response.content : "");
    } catch (err) {
      const message = err instanceof Error ? err.message : t("workspace.failedToLoadFile");
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [runId, filePath, t]);

  useEffect(() => {
    void loadFile();
  }, [loadFile]);

  // Fetch run separately — needed to know whether this file is editable.
  const loadRun = useCallback(async (): Promise<void> => {
    if (!runId) return;
    try {
      const r = await fetchRun(runId);
      setRun(r);
    } catch {
      setRun(null);
    }
  }, [runId]);

  useEffect(() => {
    void loadRun();
  }, [loadRun]);

  const editableNode = useMemo(
    () => findPausedOutputNode(filePath, runId, run),
    [filePath, runId, run],
  );
  const canEdit = !!editableNode && data?.encoding === "utf8";

  // If the node leaves the paused state while the user is mid-edit, drop edit
  // mode so the user doesn't unknowingly save against a moved target.
  useEffect(() => {
    if (!canEdit && isEditing) {
      setIsEditing(false);
    }
  }, [canEdit, isEditing]);

  const handleCopyPath = useCallback(async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(filePath);
    } catch {
      // Clipboard may be unavailable (e.g. http context) — silently ignore.
    }
  }, [filePath]);

  const handleEnterEdit = (): void => {
    if (!data || data.encoding !== "utf8") return;
    setEditValue(data.content);
    setIsEditing(true);
  };

  const handleCancelEdit = (): void => {
    setIsEditing(false);
    if (data?.encoding === "utf8") setEditValue(data.content);
  };

  const handleSave = async (): Promise<boolean> => {
    if (!editableNode) return false;
    setSavingMode("save");
    try {
      await updateNodeOutput(runId, editableNode.id, editValue);
      // Reflect the saved content as the new baseline so further edits are
      // diffed against what's actually on disk.
      setData((prev) => (prev ? { ...prev, content: editValue } : prev));
      useUIStore.getState().addToast({
        type: "success",
        message: t("preview.saveSuccess"),
      });
      setIsEditing(false);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("preview.saveFailed");
      useUIStore.getState().addToast({ type: "error", message: msg });
      return false;
    } finally {
      setSavingMode(null);
    }
  };

  const handleSaveAndApprove = async (): Promise<void> => {
    if (!editableNode) return;
    setSavingMode("approve");
    try {
      await updateNodeOutput(runId, editableNode.id, editValue);
      await useRunStore.getState().approveNode(runId, editableNode.id);
      setData((prev) => (prev ? { ...prev, content: editValue } : prev));
      setIsEditing(false);
      useUIStore.getState().addToast({
        type: "success",
        message: t("preview.saveAndApproveSuccess"),
      });
      // Refresh the run so the editable banner clears once the node leaves
      // PAUSED_FOR_REVIEW.
      void loadRun();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("preview.saveFailed");
      useUIStore.getState().addToast({ type: "error", message: msg });
    } finally {
      setSavingMode(null);
    }
  };

  const rendererType = data ? getRendererType(fileName, data.encoding) : null;
  const ext = getExtension(fileName);

  return (
    <div className="file-preview-page" data-testid="file-preview-page">
      <header className="file-preview-page__header">
        <div className="file-preview-page__title-block">
          <div className="file-preview-page__crumb">
            <Link
              to={`/activity?tab=history&run=${runId}`}
              className="file-preview-page__crumb-link"
            >
              {runId}
            </Link>
            <span className="file-preview-page__crumb-sep">/</span>
            <button
              type="button"
              className="file-preview-page__crumb-path"
              onClick={() => void handleCopyPath()}
              title={t("preview.copyPath")}
            >
              {filePath}
            </button>
          </div>
          <h1 className="file-preview-page__title">{fileName}</h1>
          {data?.size !== undefined && (
            <span className="file-preview-page__meta">{formatBytes(data.size)}</span>
          )}
        </div>
        <div className="file-preview-page__actions">
          {canEdit && !isEditing && (
            <button
              type="button"
              className="file-preview-page__action-btn"
              onClick={handleEnterEdit}
              data-testid="file-preview-edit"
              title={t("preview.editHintLong")}
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M11 1l4 4-9 9H2v-4z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t("preview.edit")}
            </button>
          )}
          {isEditing && (
            <>
              <button
                type="button"
                className="file-preview-page__action-btn"
                onClick={() => void handleSaveAndApprove()}
                disabled={savingMode !== null}
                data-testid="file-preview-save-approve"
                title={t("preview.saveAndApproveHintLong")}
              >
                {savingMode === "approve"
                  ? t("preview.saving")
                  : t("preview.saveAndApprove")}
              </button>
              <button
                type="button"
                className="file-preview-page__action-btn file-preview-page__action-btn--ghost"
                onClick={() => void handleSave()}
                disabled={savingMode !== null}
                data-testid="file-preview-save"
                title={t("preview.saveHintLong")}
              >
                {savingMode === "save" ? t("preview.saving") : t("preview.save")}
              </button>
              <button
                type="button"
                className="file-preview-page__action-btn file-preview-page__action-btn--ghost"
                onClick={handleCancelEdit}
                disabled={savingMode !== null}
                data-testid="file-preview-cancel"
              >
                {t("common.cancel")}
              </button>
            </>
          )}
          {!isEditing && (
            <button
              type="button"
              className="file-preview-page__action-btn file-preview-page__action-btn--ghost"
              onClick={() => data && downloadFile(data, fileName)}
              disabled={!data}
              data-testid="file-preview-download"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M8 2v8m0 0L4.5 6.5M8 10l3.5-3.5M2 13h12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t("preview.download")}
            </button>
          )}
          <Link
            to={`/activity?tab=history&run=${runId}`}
            className="file-preview-page__action-btn file-preview-page__action-btn--ghost"
            data-testid="file-preview-back-to-run"
          >
            {t("preview.backToRun")}
          </Link>
          <button
            type="button"
            className="file-preview-page__action-btn file-preview-page__action-btn--ghost"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                window.close();
              }
            }}
            aria-label={t("common.close")}
            title={t("common.close")}
          >
            ×
          </button>
        </div>
      </header>

      {canEdit && !isEditing && (
        <div className="file-preview-page__editable-banner" role="status">
          <span className="file-preview-page__editable-icon" aria-hidden="true">✎</span>
          <span className="file-preview-page__editable-text">
            <strong className="file-preview-page__editable-title">
              {t("preview.editableTitle")}
            </strong>
            <span className="file-preview-page__editable-body">
              {t("preview.editableBody", {
                step: editableNode?.label || editableNode?.id || "",
              })}
            </span>
          </span>
        </div>
      )}

      <main className="file-preview-page__body">
        {isLoading && (
          <div className="file-preview-page__loading">
            <span className="file-preview-page__spinner" />
            {t("common.loading")}
          </div>
        )}
        {error && !isLoading && (
          <div className="file-preview-page__error">
            <span className="file-preview-page__error-icon">&#9888;</span>
            <span>Error: {error}</span>
            <button
              type="button"
              className="file-preview-page__retry"
              onClick={() => void loadFile()}
            >
              {t("common.retry")}
            </button>
          </div>
        )}
        {data && !isLoading && !error && (
          <div className="file-preview-page__content">
            {data.truncated && (
              <div className="file-preview-page__truncation-warning">
                {t("workspace.truncationWarning", {
                  size: formatBytes(data.originalSize ?? 0),
                })}
              </div>
            )}
            <div className="file-preview-page__renderer-wrap">
              {isEditing ? (
                <textarea
                  className="file-preview-page__editor"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  spellCheck={false}
                  data-testid="file-preview-editor"
                  autoFocus
                />
              ) : (
                <>
                  {rendererType === "markdown" && <MarkdownRenderer content={data.content} />}
                  {rendererType === "code" && (
                    <CodeRenderer content={data.content} language={extensionToLanguage(ext)} />
                  )}
                  {rendererType === "text" && <TextRenderer content={data.content} />}
                  {rendererType === "binary" && (
                    <BinaryRenderer
                      fileName={fileName}
                      size={data.size}
                      content={data.content}
                      mimeType={data.mimeType}
                    />
                  )}
                  {rendererType === "pdf" && (
                    <PdfRenderer content={data.content} fileName={fileName} />
                  )}
                  {rendererType === "image" && (
                    <ImageRenderer
                      content={data.content}
                      mimeType={data.mimeType}
                      fileName={fileName}
                    />
                  )}
                  {rendererType === "html" && <HtmlRenderer content={data.content} />}
                  {rendererType === "csv" && <CsvRenderer content={data.content} />}
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
