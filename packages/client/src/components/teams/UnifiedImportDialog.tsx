import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { useTeamStore, type BatchResult } from "../../stores/teamStore";
import { useUIStore } from "../../stores/uiStore";
import "./UnifiedImportDialog.css";

type Detected =
  | { kind: "zip"; files: File[] }
  | { kind: "git"; url: string }
  | { kind: "local"; path: string }
  | { kind: "batch-local"; paths: string[] }
  | null;

interface UnifiedImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImported?: () => void;
}

/**
 * UnifiedImportDialog — replaces the 3-tab ZIP/Git/Local picker.
 *
 * Auto-detects the import source from user input:
 *   - Dropped or picked .zip files → ZIP
 *   - Text starting with http/https/git@ → Git
 *   - Text starting with / or ~ → Local path
 *   - Newline-separated local paths → batch import
 */
export function UnifiedImportDialog({
  open,
  onClose,
  onImported,
}: UnifiedImportDialogProps): JSX.Element | null {
  const { t } = useTranslation();
  const uploadTeam = useTeamStore((s) => s.uploadTeam);
  const importTeam = useTeamStore((s) => s.importTeam);
  const batchUploadZips = useTeamStore((s) => s.batchUploadZips);
  const batchImportLocal = useTeamStore((s) => s.batchImportLocal);

  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setText("");
      setFiles([]);
      setError(null);
      setBatchResult(null);
      setDragOver(false);
    }
  }, [open]);

  const detected: Detected = useMemo(() => detectSource(text, files), [text, files]);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const zipFiles = Array.from(e.dataTransfer.files).filter((f) =>
      f.name.toLowerCase().endsWith(".zip"),
    );
    if (zipFiles.length === 0) {
      setError(t("teams.dropZipOnly"));
      return;
    }
    setFiles(zipFiles);
    setError(null);
  }, [t]);

  const handleFilesPicked = useCallback((e: ChangeEvent<HTMLInputElement>): void => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;
    setFiles(picked);
    setError(null);
  }, []);

  const handleSubmit = async (): Promise<void> => {
    if (!detected) return;
    setSubmitting(true);
    setError(null);
    setBatchResult(null);
    try {
      if (detected.kind === "zip") {
        if (detected.files.length === 1) {
          await uploadTeam("zip", detected.files[0]);
        } else {
          const result = await batchUploadZips(detected.files);
          setBatchResult(result);
          if (result.errorCount === 0) {
            useUIStore.getState().addToast({
              type: "success",
              message: t("teams.batchSuccess", { count: result.importedCount }),
            });
          }
        }
      } else if (detected.kind === "git") {
        await importTeam("git", { gitUrl: detected.url });
        useUIStore.getState().addToast({ type: "success", message: t("teams.importSuccess") });
      } else if (detected.kind === "local") {
        await importTeam("local", { localPath: detected.path });
        useUIStore.getState().addToast({ type: "success", message: t("teams.importSuccess") });
      } else if (detected.kind === "batch-local") {
        const results = await Promise.allSettled(
          detected.paths.map((p) => batchImportLocal(p)),
        );
        const aggregate = aggregateBatchResults(results);
        setBatchResult(aggregate);
        if (aggregate.errorCount === 0) {
          useUIStore.getState().addToast({
            type: "success",
            message: t("teams.batchSuccess", { count: aggregate.importedCount }),
          });
        }
      }

      if (!batchResult) {
        onImported?.();
        onClose();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("teams.importFailed");
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const pillLabel = describeDetected(detected, t);

  return (
    <div
      className="unified-import"
      role="dialog"
      aria-modal="true"
      aria-label={t("teams.unifiedImport.title")}
      onClick={onClose}
      data-testid="unified-import-dialog"
    >
      <div
        className="unified-import__panel"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="unified-import__head">
          <div>
            <h2 className="unified-import__title">
              {t("teams.unifiedImport.title")}
            </h2>
            <p className="unified-import__sub">
              {t("teams.unifiedImport.sub")}
            </p>
          </div>
          <button
            className="unified-import__close"
            onClick={onClose}
            aria-label={t("common.close")}
            type="button"
          >
            &times;
          </button>
        </header>

        <div
          className={`unified-import__dropzone${dragOver ? " unified-import__dropzone--over" : ""}${
            files.length > 0 ? " unified-import__dropzone--has-files" : ""
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          data-testid="unified-import-dropzone"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            multiple
            style={{ display: "none" }}
            onChange={handleFilesPicked}
          />
          {files.length === 0 ? (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d="M12 3v12M6 9l6-6 6 6M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
              <p className="unified-import__dropzone-text">
                {t("teams.unifiedImport.dropzone")}
              </p>
            </>
          ) : (
            <div className="unified-import__files">
              {files.map((f) => (
                <span key={f.name} className="unified-import__file-chip">
                  {f.name}
                </span>
              ))}
              <button
                type="button"
                className="unified-import__clear"
                onClick={(e) => {
                  e.stopPropagation();
                  setFiles([]);
                }}
              >
                {t("common.cancel")}
              </button>
            </div>
          )}
        </div>

        <div className="unified-import__or">{t("teams.unifiedImport.or")}</div>

        <label className="unified-import__field">
          <span className="unified-import__field-label">
            {t("teams.unifiedImport.textLabel")}
          </span>
          <textarea
            className="unified-import__textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("teams.unifiedImport.textPlaceholder")}
            rows={3}
            spellCheck={false}
            data-testid="unified-import-text"
          />
        </label>

        <div className="unified-import__detection">
          <span className="unified-import__detection-label">
            {t("teams.unifiedImport.detected")}
          </span>
          <span
            className={`unified-import__detection-pill${
              detected ? ` unified-import__detection-pill--${detected.kind}` : " unified-import__detection-pill--none"
            }`}
            data-testid="unified-import-detection"
          >
            {pillLabel}
          </span>
        </div>

        {error && (
          <div className="unified-import__error" role="alert">
            {error}
          </div>
        )}

        {batchResult && (
          <div className="unified-import__batch-result">
            <p>
              ✓ {t("teams.batchSuccess", { count: batchResult.importedCount })}
            </p>
            {batchResult.errorCount > 0 && (
              <>
                <p className="unified-import__batch-errors-head">
                  ⚠ {t("teams.batchFailed", { count: batchResult.errorCount })}
                </p>
                <ul className="unified-import__batch-errors">
                  {batchResult.errors.map((e, i) => (
                    <li key={i}>
                      <strong>{e.name}</strong>: {e.error}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        <div className="unified-import__actions">
          <button
            type="button"
            className="unified-import__btn unified-import__btn--ghost"
            onClick={onClose}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="unified-import__btn unified-import__btn--primary"
            onClick={() => void handleSubmit()}
            disabled={!detected || submitting}
            data-testid="unified-import-submit"
          >
            {submitting ? t("teams.importing") : t("teams.import")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Detection logic ────────────────────────────────────────────────── */

export function detectSource(text: string, files: File[]): Detected {
  // Files take priority — once dropped, we're committed to a ZIP import.
  if (files.length > 0) {
    return { kind: "zip", files };
  }
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Multi-line input → check for batch-local paths
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length > 1) {
    const allLocal = lines.every((l) => l.startsWith("/") || l.startsWith("~"));
    if (allLocal) return { kind: "batch-local", paths: lines };
    return null;
  }

  const single = lines[0];
  if (/^(https?:\/\/|git@)/.test(single)) {
    return { kind: "git", url: single };
  }
  if (single.startsWith("/") || single.startsWith("~")) {
    return { kind: "local", path: single };
  }
  return null;
}

function describeDetected(detected: Detected, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (!detected) return t("teams.unifiedImport.detectedNone");
  switch (detected.kind) {
    case "zip":
      return detected.files.length === 1
        ? t("teams.unifiedImport.detectedZip")
        : t("teams.unifiedImport.detectedBatchZip", { count: detected.files.length });
    case "git":
      return t("teams.unifiedImport.detectedGit");
    case "local":
      return t("teams.unifiedImport.detectedLocal");
    case "batch-local":
      return t("teams.unifiedImport.detectedBatchLocal", { count: detected.paths.length });
    default:
      return "";
  }
}

function aggregateBatchResults(
  results: PromiseSettledResult<BatchResult>[],
): BatchResult {
  let importedCount = 0;
  let errorCount = 0;
  const errors: BatchResult["errors"] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      importedCount += r.value.importedCount;
      errorCount += r.value.errorCount;
      errors.push(...r.value.errors);
    } else {
      errorCount += 1;
      errors.push({ name: "(path)", error: r.reason instanceof Error ? r.reason.message : String(r.reason) });
    }
  }
  return { importedCount, errorCount, errors };
}
