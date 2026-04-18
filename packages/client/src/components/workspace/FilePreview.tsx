import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { WorkspaceFileResponse } from "@o-team/shared";
import { fetchWorkspaceFile, fetchFileContent } from "../../lib/workspace-api";
import { MarkdownRenderer } from "./renderers/MarkdownRenderer";
import { CodeRenderer, extensionToLanguage } from "./renderers/CodeRenderer";
import { TextRenderer } from "./renderers/TextRenderer";
import { BinaryRenderer, formatBytes } from "./renderers/BinaryRenderer";
import { PdfRenderer } from "./renderers/PdfRenderer";
import { ImageRenderer } from "./renderers/ImageRenderer";
import { HtmlRenderer } from "./renderers/HtmlRenderer";
import { CsvRenderer } from "./renderers/CsvRenderer";
import "./FilePreview.css";

/**
 * Props for the FilePreview component.
 *
 * Two exclusive modes:
 *  - Run workspace mode: provide runId + filePath
 *  - Direct file mode: provide absolutePath (for team directory preview)
 *
 * fileName is always required for renderer selection.
 */
export interface FilePreviewProps {
  /** Run identifier (run workspace mode) */
  runId?: string;
  /** Relative file path from workspace root (run workspace mode) */
  filePath?: string;
  /** Absolute server file path (direct file mode, for team directory preview) */
  absolutePath?: string;
  /** Display name of the file */
  fileName: string;
}

/** Renderer type identifiers for extension-based routing. */
type RendererType =
  | "markdown"
  | "code"
  | "text"
  | "binary"
  | "pdf"
  | "image"
  | "html"
  | "csv";

/** Map of file extensions to renderer types. */
const RENDERER_MAP: Record<string, RendererType> = {
  md: "markdown",
  ts: "code",
  tsx: "code",
  js: "code",
  jsx: "code",
  py: "code",
  go: "code",
  rs: "code",
  sh: "code",
  yaml: "code",
  yml: "code",
  json: "code",
  xml: "code",
  toml: "code",
  css: "code",
  sql: "code",
  rb: "code",
  java: "code",
  c: "code",
  cpp: "code",
  h: "code",
  hpp: "code",
  txt: "text",
  log: "text",
  env: "text",
  pdf: "pdf",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  html: "html",
  htm: "html",
  csv: "csv",
};

/**
 * Extract file extension from a filename.
 *
 * @param fileName - File name (e.g., "index.ts")
 * @returns Extension without dot (e.g., "ts"), or empty string if none
 */
function getExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot === -1 || lastDot === fileName.length - 1) return "";
  return fileName.slice(lastDot + 1).toLowerCase();
}

/**
 * Determine which renderer to use based on file extension and encoding.
 * Falls back to TextRenderer for unknown utf8 files, BinaryRenderer for base64.
 *
 * @param fileName - File name for extension lookup
 * @param encoding - Content encoding from the API response
 * @returns RendererType identifier
 */
function getRendererType(
  fileName: string,
  encoding: "utf8" | "base64"
): RendererType {
  const ext = getExtension(fileName);
  const mapped = RENDERER_MAP[ext];
  if (mapped) return mapped;
  // Fallback: utf8 = text, base64 = binary
  return encoding === "utf8" ? "text" : "binary";
}

/**
 * FilePreview fetches and displays file content from the workspace.
 * Supports two modes:
 *  - Run workspace mode: fetches via runId + filePath
 *  - Direct file mode: fetches via absolutePath (team directory preview)
 *
 * Selects the correct renderer based on file extension and encoding,
 * handles loading/error states, and shows a truncation warning when applicable.
 */
export function FilePreview({
  runId,
  filePath,
  absolutePath,
  fileName,
}: FilePreviewProps): JSX.Element {
  const { t } = useTranslation();
  const [data, setData] = useState<WorkspaceFileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFile = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setData(null);

    try {
      let response: WorkspaceFileResponse;
      if (absolutePath) {
        response = await fetchFileContent(absolutePath);
      } else if (runId && filePath) {
        response = await fetchWorkspaceFile(runId, filePath);
      } else {
        throw new Error(t("workspace.failedToLoadFile"));
      }
      setData(response);
    } catch (err) {
      const message = err instanceof Error ? err.message : t("workspace.failedToLoadFile");
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [absolutePath, runId, filePath]);

  useEffect(() => {
    void loadFile();
  }, [loadFile]);

  if (isLoading) {
    return (
      <div className="file-preview__loading">
        <span className="file-preview__spinner" />
        {t("common.loading")}
      </div>
    );
  }

  if (error) {
    return (
      <div className="file-preview__error">
        <span className="file-preview__error-icon">&#9888;</span>
        <span>Error: {error}</span>
        <button
          className="file-preview__retry"
          onClick={() => void loadFile()}
          type="button"
          aria-label={t("common.retry")}
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  if (!data) {
    return <div className="file-preview__error">{t("workspace.noData")}</div>;
  }

  const rendererType = getRendererType(fileName, data.encoding);
  const ext = getExtension(fileName);

  return (
    <div className="file-preview">
      {data.truncated && (
        <div className="file-preview__truncation-warning">
          {t("workspace.truncationWarning", { size: formatBytes(data.originalSize!) })}
        </div>
      )}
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
        <ImageRenderer content={data.content} mimeType={data.mimeType} fileName={fileName} />
      )}
      {rendererType === "html" && <HtmlRenderer content={data.content} />}
      {rendererType === "csv" && <CsvRenderer content={data.content} />}
    </div>
  );
}
