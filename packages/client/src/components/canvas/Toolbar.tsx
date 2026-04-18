import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useUIStore } from "../../stores/uiStore";
import type { ImportYamlResult } from "../../lib/workflows-api";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { NameDialog } from "./NameDialog";
import { ImportPreviewDialog } from "./ImportPreviewDialog";
import { RunControls } from "./RunControls";
import "./Toolbar.css";

/** Props for the Toolbar component. */
interface ToolbarProps {
  /** Called after a brand-new workflow is saved for the first time (POST). */
  onNewWorkflowSaved?: (workflowId: string) => void;
  /** Toggle the workflow browser panel open/closed. */
  onBrowserToggle?: () => void;
  /** Whether the browser panel is currently open. */
  browserOpen?: boolean;
  /** Create a new empty workflow (reset canvas + navigate to /canvas). */
  onNewWorkflow?: () => void;
}

/** Dialog mode for the NameDialog component. */
type NameDialogMode = "save" | "template";

/**
 * Toolbar renders the top action bar for the canvas page.
 *
 * Displays workflow name with dirty indicator, Save button,
 * Save as Template button, and a disabled Run button.
 */
export function Toolbar({ onNewWorkflowSaved, onBrowserToggle, browserOpen, onNewWorkflow }: ToolbarProps): JSX.Element {
  const { t } = useTranslation();
  const currentWorkflow = useWorkflowStore((s) => s.currentWorkflow);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const isLoading = useWorkflowStore((s) => s.isLoading);
  const createWorkflow = useWorkflowStore((s) => s.createWorkflow);
  const updateWorkflow = useWorkflowStore((s) => s.updateWorkflow);
  const saveAsTemplate = useWorkflowStore((s) => s.saveAsTemplate);
  const isGenerating = useWorkflowStore((s) => s.isGenerating);
  const generateAllPrompts = useWorkflowStore((s) => s.generateAllPrompts);
  const exportYaml = useWorkflowStore((s) => s.exportYaml);

  const [showNameDialog, setShowNameDialog] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportYamlResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nameDialogMode, setNameDialogMode] = useState<NameDialogMode>("save");
  const [showNewConfirm, setShowNewConfirm] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const shortcutsRef = useRef<HTMLDivElement>(null);

  // Close shortcuts overlay when clicking outside it
  useEffect(() => {
    if (!showShortcuts) return;
    const handleOutsideClick = (e: MouseEvent): void => {
      if (shortcutsRef.current && !shortcutsRef.current.contains(e.target as Node)) {
        setShowShortcuts(false);
      }
    };
    const handleEscape = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setShowShortcuts(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showShortcuts]);

  const handleSave = (): void => {
    if (currentWorkflow) {
      void updateWorkflow();
    } else {
      setNameDialogMode("save");
      setShowNameDialog(true);
    }
  };

  const handleSaveAsTemplate = (): void => {
    setNameDialogMode("template");
    setShowNameDialog(true);
  };

  const handleNew = (): void => {
    if (isDirty) {
      setShowNewConfirm(true);
    } else {
      onNewWorkflow?.();
    }
  };

  const handleNameConfirm = (name: string): void => {
    setShowNameDialog(false);
    if (nameDialogMode === "save") {
      void createWorkflow(name).then((workflow) => {
        onNewWorkflowSaved?.(workflow._id);
      });
    } else {
      void saveAsTemplate(name);
    }
  };

  const handleExportYaml = (): void => {
    void exportYaml();
  };

  const handleImportYaml = (): void => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = await useWorkflowStore.getState().importYaml(text);
    if (result) {
      setImportPreview(result);
    }
    // Reset file input so same file can be re-selected
    e.target.value = "";
  };

  const handleImportConfirm = (): void => {
    if (importPreview) {
      useWorkflowStore.getState().loadImportedWorkflow(importPreview);
      useUIStore.getState().addToast({ type: "success", message: t("canvas.yamlImportSuccess") });
    }
    setImportPreview(null);
  };

  const defaultDialogName =
    nameDialogMode === "template"
      ? t("canvas.untitledTemplate", { name: currentWorkflow?.name ?? t("canvas.untitledWorkflow") })
      : "";

  // Platform-appropriate modifier key label
  const metaLabel = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";

  const shortcutRows: Array<{ keys: string[]; descKey: string }> = [
    { keys: [metaLabel, "S"], descKey: "shortcuts.save" },
    { keys: [metaLabel, "↵"], descKey: "shortcuts.run" },
    { keys: [metaLabel, "."], descKey: "shortcuts.cancel" },
  ];

  return (
    <div className="toolbar" data-testid="toolbar">
      <div className="toolbar__name">
        {currentWorkflow?.name ?? t("canvas.untitledWorkflow")}
        {isDirty && <span className="toolbar__dirty-dot" data-testid="dirty-dot" />}
        {isDirty && <span className="toolbar__unsaved-label" data-testid="unsaved-label">{t("canvas.unsaved")}</span>}
      </div>
      <button
        className="toolbar__btn"
        onClick={handleNew}
        disabled={isLoading}
        data-testid="new-btn"
      >
        {t("browser.new")}
      </button>
      <button
        className={`toolbar__btn ${browserOpen ? "toolbar__btn--active" : ""}`}
        onClick={onBrowserToggle}
        disabled={isLoading}
        data-testid="browser-toggle-btn"
        aria-expanded={browserOpen}
        aria-label={t("canvas.browseWorkflowsTooltip")}
        title={t("canvas.browseWorkflowsTooltip")}
      >
        <span aria-hidden="true">&#9776;</span> {t("canvas.browseWorkflows")}
      </button>
      <button
        className={`toolbar__btn${isDirty ? " toolbar__btn--primary" : ""}`}
        onClick={handleSave}
        disabled={!isDirty || isLoading}
        data-testid="save-btn"
      >
        {t("common.save")}
      </button>
      <button
        className="toolbar__btn"
        onClick={handleSaveAsTemplate}
        disabled={isLoading}
        data-testid="template-btn"
      >
        {t("canvas.saveAsTemplate")}
      </button>
      <button
        className="toolbar__btn"
        onClick={() => void generateAllPrompts()}
        disabled={isGenerating || isLoading || !currentWorkflow}
        data-testid="generate-all-btn"
        title={t("canvas.generateAllPromptsTooltip")}
      >
        {isGenerating ? t("canvas.generating") : t("canvas.generateAllPrompts")}
      </button>
      <button
        className="toolbar__btn"
        onClick={handleExportYaml}
        disabled={isLoading || !currentWorkflow}
        data-testid="export-yaml-btn"
        title={t("canvas.exportYamlTooltip")}
      >
        {t("canvas.exportYaml")}
      </button>
      <button
        className="toolbar__btn"
        onClick={handleImportYaml}
        disabled={isLoading}
        data-testid="import-yaml-btn"
        title={t("canvas.importYamlTooltip")}
      >
        {t("canvas.importYaml")}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".yaml,.yml"
        style={{ display: "none" }}
        onChange={(e) => void handleFileSelected(e)}
        data-testid="import-yaml-input"
      />
      <RunControls />
      <div className="toolbar__shortcuts-wrapper" ref={shortcutsRef}>
        <button
          className={`toolbar__shortcuts-btn${showShortcuts ? " toolbar__shortcuts-btn--active" : ""}`}
          onClick={() => setShowShortcuts((v) => !v)}
          type="button"
          aria-label={t("shortcuts.help")}
          aria-expanded={showShortcuts}
          data-testid="shortcuts-help-btn"
        >
          ?
        </button>
        {showShortcuts && (
          <div
            className="toolbar__shortcuts-overlay"
            role="dialog"
            aria-label={t("shortcuts.title")}
            data-testid="shortcuts-overlay"
          >
            <p className="toolbar__shortcuts-title">{t("shortcuts.title")}</p>
            <table className="toolbar__shortcuts-table">
              <tbody>
                {shortcutRows.map(({ keys, descKey }) => (
                  <tr key={descKey}>
                    <td className="toolbar__shortcuts-key">
                      {keys.map((k, i) => (
                        <span key={i}>
                          <kbd>{k}</kbd>
                          {i < keys.length - 1 && " + "}
                        </span>
                      ))}
                    </td>
                    <td className="toolbar__shortcuts-desc">{t(descKey)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {showNameDialog && (
        <NameDialog
          title={nameDialogMode === "save" ? t("canvas.saveWorkflow") : t("canvas.saveAsTemplate")}
          defaultName={defaultDialogName}
          onConfirm={handleNameConfirm}
          onCancel={() => setShowNameDialog(false)}
        />
      )}
      <ConfirmDialog
        open={showNewConfirm}
        title={t("browser.new")}
        message={t("browser.unsavedChanges")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        variant="default"
        onConfirm={() => {
          setShowNewConfirm(false);
          onNewWorkflow?.();
        }}
        onCancel={() => setShowNewConfirm(false)}
      />
      <ImportPreviewDialog
        open={importPreview !== null}
        name={importPreview?.name ?? ""}
        nodeCount={importPreview?.nodes.length ?? 0}
        edgeCount={importPreview?.edges.length ?? 0}
        unresolvedTeams={importPreview?.unresolvedTeams ?? []}
        onConfirm={handleImportConfirm}
        onCancel={() => setImportPreview(null)}
      />
    </div>
  );
}
