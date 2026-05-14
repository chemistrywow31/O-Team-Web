import { useState, useEffect, useCallback, type DragEvent, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useTeamStore, type BatchResult } from "../../stores/teamStore";
import { FolderBrowser } from "./FolderBrowser";
import {
  addRecentFolder,
  getRecentFolders,
  removeRecentFolder,
} from "../../lib/recent-folders";
import "./TeamUploadDialog.css";

/** Props for the TeamUploadDialog component. */
export interface TeamUploadDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Active tab type for the upload dialog. */
type UploadTab = "zip" | "git" | "local";

/** Tab translation key configuration. */
const TAB_CONFIG: { key: UploadTab; labelKey: string }[] = [
  { key: "zip", labelKey: "teams.tabZip" },
  { key: "git", labelKey: "teams.tabGit" },
  { key: "local", labelKey: "teams.tabLocal" },
];

/**
 * TeamUploadDialog is a modal with 3 tabs for importing teams.
 *
 * Supports ZIP file upload (single or multiple), Git repository clone,
 * and local path import (single team or batch from parent directory).
 */
export function TeamUploadDialog({ isOpen, onClose }: TeamUploadDialogProps): JSX.Element | null {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<UploadTab>("zip");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [zipFiles, setZipFiles] = useState<File[]>([]);
  const [gitUrl, setGitUrl] = useState("");
  const [localPath, setLocalPath] = useState("");
  const [customName, setCustomName] = useState("");
  // batchMode removed — server auto-detects single vs multi-folder
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);
  const [browseNavigateTo, setBrowseNavigateTo] = useState<string>("");
  const [recentFolders, setRecentFolders] = useState<string[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const uploadTeam = useTeamStore((s) => s.uploadTeam);
  const importTeam = useTeamStore((s) => s.importTeam);
  // batchImportLocal no longer needed — auto-detect via importTeam
  const batchUploadZips = useTeamStore((s) => s.batchUploadZips);

  /** Handle drag over to enable drop. */
  const handleDragOver = useCallback((e: DragEvent<HTMLLabelElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLLabelElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  /** Handle file drop on the dropzone. */
  const handleDrop = useCallback((e: DragEvent<HTMLLabelElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.name.endsWith(".zip"));
    if (files.length > 0) {
      setZipFiles(files);
      setErrorMessage(null);
    } else {
      setErrorMessage(t("teams.dropZipOnly"));
    }
  }, []);

  /** Handle file input change (supports multiple). */
  const handleFileChange = useCallback((e: ChangeEvent<HTMLInputElement>): void => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    setZipFiles(files);
  }, []);

  /** Reset form state when dialog opens/closes; load recent folders when opening. */
  useEffect(() => {
    if (isOpen) {
      setRecentFolders(getRecentFolders());
      return;
    }
    setActiveTab("zip");
    setIsSubmitting(false);
    setErrorMessage(null);
    setZipFiles([]);
    setGitUrl("");
    setLocalPath("");
    setCustomName("");
    // batchMode reset removed — auto-detect handles this
    setBatchResult(null);
    setBrowseNavigateTo("");
    setIsDragging(false);
  }, [isOpen]);

  /** Remove a specific recent folder (both from store and local state). */
  const handleRemoveRecent = useCallback((folderPath: string): void => {
    removeRecentFolder(folderPath);
    setRecentFolders((prev) => prev.filter((p) => p !== folderPath));
  }, []);

  /** Close on Escape key. */
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  /** Handle form submission based on active tab. */
  const handleSubmit = useCallback(async (): Promise<void> => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setBatchResult(null);

    try {
      const name = customName.trim() || undefined;

      if (activeTab === "zip" && zipFiles.length > 0) {
        const result = await batchUploadZips(zipFiles);
        setBatchResult(result);
        if (result.errorCount === 0) {
          onClose();
        } else {
          setIsSubmitting(false);
        }
      } else if (activeTab === "git" && gitUrl.trim()) {
        await importTeam("git", { gitUrl: gitUrl.trim(), name });
        onClose();
      } else if (activeTab === "local" && localPath.trim()) {
        // Auto-detect: server tries single team first, falls back to batch
        const trimmedPath = localPath.trim();
        const result = await importTeam("local", { localPath: trimmedPath, name });
        if (result) {
          // Batch result returned (multi-folder auto-detected)
          if (result.importedCount > 0) {
            addRecentFolder(trimmedPath);
            setRecentFolders(getRecentFolders());
          }
          setBatchResult(result);
          if (result.errorCount === 0) {
            onClose();
          } else {
            setIsSubmitting(false);
          }
        } else {
          // Single team imported successfully
          addRecentFolder(trimmedPath);
          setRecentFolders(getRecentFolders());
          onClose();
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("teams.importFailed");
      setErrorMessage(message);
      setIsSubmitting(false);
    }
  }, [
    activeTab, zipFiles, gitUrl, localPath, customName,
    uploadTeam, importTeam, batchUploadZips, onClose,
  ]);

  /** Check whether the submit button should be disabled. */
  const isSubmitDisabled = (): boolean => {
    if (isSubmitting) return true;
    if (activeTab === "zip") return zipFiles.length === 0;
    if (activeTab === "git") return gitUrl.trim() === "";
    if (activeTab === "local") return localPath.trim() === "";
    return true;
  };

  /** Get the submit button label. */
  const getSubmitLabel = (): string => {
    if (isSubmitting) return t("teams.importing");
    if (activeTab === "zip" && zipFiles.length > 1) return t("teams.uploadCount", { count: zipFiles.length });
    // Removed batchMode label — auto-detect handles it
    return activeTab === "zip" ? t("teams.upload") : t("teams.import");
  };

  /** Get display text for selected ZIP files. */
  const getZipLabel = (): string => {
    if (zipFiles.length === 0) return "";
    if (zipFiles.length === 1) return zipFiles[0].name;
    return t("teams.filesSelected", { count: zipFiles.length });
  };

  if (!isOpen) return null;

  return (
    <div className="upload-backdrop" onClick={onClose}>
      <div className="upload-modal" onClick={(e) => e.stopPropagation()}>
        <div className="upload-modal__header">
          <h2 className="upload-modal__title">{t("teams.importTitle")}</h2>
          <button className="upload-modal__close" onClick={onClose} aria-label={t("common.close")}>
            &times;
          </button>
        </div>

        <div className="upload-modal__tabs">
          {TAB_CONFIG.map((tab) => (
            <button
              key={tab.key}
              className={`upload-modal__tab ${activeTab === tab.key ? "upload-modal__tab--active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
              disabled={isSubmitting}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        <div className="upload-modal__content">
          {activeTab === "zip" && (
            <div className="upload-modal__form">
              <label
                className={`upload-modal__dropzone${isDragging ? " upload-modal__dropzone--dragging" : ""}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  accept=".zip"
                  multiple
                  className="upload-modal__file-input"
                  onChange={handleFileChange}
                  disabled={isSubmitting}
                />
                {zipFiles.length > 0 ? (
                  <span className="upload-modal__filename">{getZipLabel()}</span>
                ) : (
                  <span className="upload-modal__dropzone-text">
                    {t("teams.dropzoneText")}
                  </span>
                )}
              </label>
              {zipFiles.length <= 1 && (
                <input
                  type="text"
                  className="upload-modal__input"
                  placeholder={t("teams.teamNameOptional")}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  disabled={isSubmitting}
                />
              )}
            </div>
          )}

          {activeTab === "git" && (
            <div className="upload-modal__form">
              <input
                type="text"
                className="upload-modal__input"
                placeholder={t("teams.gitUrlPlaceholder")}
                value={gitUrl}
                onChange={(e) => setGitUrl(e.target.value)}
                disabled={isSubmitting}
              />
              <input
                type="text"
                className="upload-modal__input"
                placeholder={t("teams.teamNameOptional")}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          )}

          {activeTab === "local" && (
            <div className="upload-modal__form">
              <input
                type="text"
                className="upload-modal__input"
                placeholder={t("teams.localPathPlaceholder")}
                value={localPath}
                onChange={(e) => setLocalPath(e.target.value)}
                onKeyDown={(e: ReactKeyboardEvent<HTMLInputElement>) => {
                  if (e.key === "Enter" && localPath.trim()) {
                    setBrowseNavigateTo(localPath.trim());
                  }
                }}
                disabled={isSubmitting}
              />
              <FolderBrowser
                onSelect={(selectedPath) => setLocalPath(selectedPath)}
                navigateTo={browseNavigateTo}
                recentFolders={recentFolders}
                onRemoveRecent={handleRemoveRecent}
              />
              <input
                type="text"
                className="upload-modal__input"
                placeholder={t("teams.teamNameOptional")}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                disabled={isSubmitting}
              />
              <p className="upload-modal__hint">{t("teams.localAutoDetectHint")}</p>
            </div>
          )}

          {batchResult && (
            <div className="upload-modal__batch-result">
              <p className="upload-modal__batch-success">
                {t("teams.batchSuccess", { count: batchResult.importedCount })}
              </p>
              {batchResult.errors.length > 0 && (
                <div className="upload-modal__batch-errors">
                  <p>{t("teams.batchFailed", { count: batchResult.errorCount })}</p>
                  <ul>
                    {batchResult.errors.map((e, i) => (
                      <li key={i}>
                        <strong>{e.name}</strong>: {e.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {errorMessage && <p className="upload-modal__error">{errorMessage}</p>}
        </div>

        <div className="upload-modal__footer">
          {batchResult ? (
            <button className="upload-modal__submit" onClick={onClose}>
              {t("common.done")}
            </button>
          ) : (
            <button
              className="upload-modal__submit"
              onClick={handleSubmit}
              disabled={isSubmitDisabled()}
            >
              {getSubmitLabel()}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
