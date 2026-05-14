import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useUIStore } from "../../stores/uiStore";
import { useRunStore } from "../../stores/runStore";
import type { ImportYamlResult } from "../../lib/workflows-api";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { NameDialog } from "../canvas/NameDialog";
import { ImportPreviewDialog } from "../canvas/ImportPreviewDialog";
import { WorkflowBrowserPanel } from "../canvas/WorkflowBrowserPanel";
import "./WorkflowToolbar.css";

interface WorkflowToolbarProps {
  onNewWorkflowSaved?: (workflowId: string) => void;
  onNewWorkflow?: () => void;
  onBrowserNavigate?: (workflowId: string) => void;
  /** Primary CTA: save and/or open Run tab. */
  onRunRequested?: () => void;
}

/**
 * WorkflowToolbar — streamlined top bar for the Workflow page.
 *
 * Changes vs. legacy Toolbar:
 *   - Save+Run merged into a single primary CTA that saves when dirty
 *     and then opens the Run tab (actual run handled by right panel).
 *   - Secondary actions (Import/Export/Templates/Generate) collected
 *     under a "⋯" overflow menu to reduce clutter.
 *   - Inline workflow name edit (click to rename; no modal).
 */
export function WorkflowToolbar({
  onNewWorkflowSaved,
  onNewWorkflow,
  onBrowserNavigate,
  onRunRequested,
}: WorkflowToolbarProps): JSX.Element {
  const { t } = useTranslation();
  const currentWorkflow = useWorkflowStore((s) => s.currentWorkflow);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const isLoading = useWorkflowStore((s) => s.isLoading);
  const isGenerating = useWorkflowStore((s) => s.isGenerating);
  const createWorkflow = useWorkflowStore((s) => s.createWorkflow);
  const updateWorkflow = useWorkflowStore((s) => s.updateWorkflow);
  const saveAsTemplate = useWorkflowStore((s) => s.saveAsTemplate);
  const generateAllPrompts = useWorkflowStore((s) => s.generateAllPrompts);
  const exportYaml = useWorkflowStore((s) => s.exportYaml);
  const activeRun = useRunStore((s) => s.activeRun);

  const [showNameDialog, setShowNameDialog] = useState(false);
  const [nameDialogMode, setNameDialogMode] = useState<"save" | "template">("save");
  const [importPreview, setImportPreview] = useState<ImportYamlResult | null>(null);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [showNewConfirm, setShowNewConfirm] = useState(false);
  const overflowRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!overflowOpen) return;
    const onClick = (e: MouseEvent): void => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setOverflowOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOverflowOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [overflowOpen]);

  const isExecutionMode = activeRun !== null;
  const canRun = !!currentWorkflow && !isDirty && !isLoading && !isExecutionMode;
  const needsName = !currentWorkflow;
  const primaryLabel = isExecutionMode
    ? t("workflow.running")
    : needsName
      ? t("workflow.save")
      : isDirty
        ? t("workflow.saveAndRun")
        : t("canvas.run");

  const handlePrimary = (): void => {
    if (isExecutionMode) return;
    if (needsName) {
      setNameDialogMode("save");
      setShowNameDialog(true);
      return;
    }
    if (isDirty) {
      void updateWorkflow().then(() => onRunRequested?.());
    } else {
      onRunRequested?.();
    }
  };

  const handleNameConfirm = (name: string): void => {
    setShowNameDialog(false);
    if (nameDialogMode === "save") {
      void createWorkflow(name).then((workflow) => {
        onNewWorkflowSaved?.(workflow._id);
        onRunRequested?.();
      });
    } else {
      void saveAsTemplate(name);
    }
  };

  const handleRenameInline = (newName: string): void => {
    if (!currentWorkflow || !newName.trim()) return;
    useWorkflowStore.setState({
      currentWorkflow: { ...currentWorkflow, name: newName.trim() },
      isDirty: true,
    });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = await useWorkflowStore.getState().importYaml(text);
    if (result) setImportPreview(result);
    e.target.value = "";
  };

  const handleImportConfirm = (): void => {
    if (importPreview) {
      useWorkflowStore.getState().loadImportedWorkflow(importPreview);
      useUIStore.getState().addToast({ type: "success", message: t("canvas.yamlImportSuccess") });
    }
    setImportPreview(null);
  };

  const handleNew = (): void => {
    if (isDirty) {
      setShowNewConfirm(true);
    } else {
      onNewWorkflow?.();
    }
  };

  return (
    <>
      <div className="wf-toolbar" data-testid="toolbar">
        <div className="wf-toolbar__left">
          <NameInline
            name={currentWorkflow?.name ?? ""}
            placeholder={t("canvas.untitledWorkflow")}
            isDirty={isDirty}
            onRename={handleRenameInline}
          />
        </div>

        <div className="wf-toolbar__right">
          <button
            className="wf-toolbar__btn"
            onClick={handleNew}
            disabled={isLoading}
            type="button"
            data-testid="new-btn"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <line x1="8" y1="3" x2="8" y2="13" />
              <line x1="3" y1="8" x2="13" y2="8" />
            </svg>
            {t("browser.new")}
          </button>
          <button
            className={`wf-toolbar__btn${browserOpen ? " wf-toolbar__btn--active" : ""}`}
            onClick={() => setBrowserOpen((v) => !v)}
            disabled={isLoading}
            type="button"
            data-testid="browser-toggle-btn"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M2 4h4l1 1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4z" />
            </svg>
            {t("workflow.open")}
          </button>

          <div className="wf-toolbar__overflow" ref={overflowRef}>
            <button
              className={`wf-toolbar__btn wf-toolbar__btn--icon${overflowOpen ? " wf-toolbar__btn--active" : ""}`}
              onClick={() => setOverflowOpen((v) => !v)}
              type="button"
              aria-label={t("workflow.moreActions")}
            >
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <circle cx="3" cy="8" r="1.3" />
                <circle cx="8" cy="8" r="1.3" />
                <circle cx="13" cy="8" r="1.3" />
              </svg>
            </button>
            {overflowOpen && (
              <div className="wf-toolbar__menu" role="menu">
                <button
                  className="wf-toolbar__menu-item"
                  onClick={() => {
                    setOverflowOpen(false);
                    setNameDialogMode("template");
                    setShowNameDialog(true);
                  }}
                  disabled={isLoading}
                  type="button"
                  role="menuitem"
                >
                  {t("canvas.saveAsTemplate")}
                </button>
                <button
                  className="wf-toolbar__menu-item"
                  onClick={() => {
                    setOverflowOpen(false);
                    void generateAllPrompts();
                  }}
                  disabled={isGenerating || isLoading || !currentWorkflow}
                  type="button"
                  role="menuitem"
                >
                  {isGenerating ? t("canvas.generating") : t("canvas.generateAllPrompts")}
                </button>
                <div className="wf-toolbar__menu-divider" />
                <button
                  className="wf-toolbar__menu-item"
                  onClick={() => {
                    setOverflowOpen(false);
                    void exportYaml();
                  }}
                  disabled={isLoading || !currentWorkflow}
                  type="button"
                  role="menuitem"
                >
                  {t("canvas.exportYaml")}
                </button>
                <button
                  className="wf-toolbar__menu-item"
                  onClick={() => {
                    setOverflowOpen(false);
                    fileInputRef.current?.click();
                  }}
                  disabled={isLoading}
                  type="button"
                  role="menuitem"
                >
                  {t("canvas.importYaml")}
                </button>
              </div>
            )}
          </div>

          <button
            className={`wf-toolbar__primary${isDirty ? " wf-toolbar__primary--dirty" : ""}`}
            onClick={handlePrimary}
            disabled={isLoading || isExecutionMode}
            type="button"
            data-testid="primary-cta"
            title={primaryLabel}
          >
            {isExecutionMode ? (
              <span className="wf-toolbar__primary-pulse" aria-hidden="true" />
            ) : isDirty ? (
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M3 8l3 3 7-7" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <polygon points="4,3 13,8 4,13" />
              </svg>
            )}
            <span>{primaryLabel}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".yaml,.yml"
            style={{ display: "none" }}
            onChange={(e) => void handleFileSelected(e)}
          />
        </div>

        <WorkflowBrowserPanel
          open={browserOpen}
          onClose={() => setBrowserOpen(false)}
          onNavigate={(id) => {
            setBrowserOpen(false);
            onBrowserNavigate?.(id);
          }}
        />
      </div>

      {showNameDialog && (
        <NameDialog
          title={
            nameDialogMode === "save"
              ? t("canvas.saveWorkflow")
              : t("canvas.saveAsTemplate")
          }
          defaultName={
            nameDialogMode === "template"
              ? t("canvas.untitledTemplate", {
                  name: currentWorkflow?.name ?? t("canvas.untitledWorkflow"),
                })
              : ""
          }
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
    </>
  );
}

/** Inline-editable workflow name with dirty indicator. */
function NameInline({
  name,
  placeholder,
  isDirty,
  onRename,
}: {
  name: string;
  placeholder: string;
  isDirty: boolean;
  onRename: (newName: string) => void;
}): JSX.Element {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(name);
  }, [name]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = (): void => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== name) onRename(draft.trim());
  };

  return (
    <div className="wf-name">
      {editing ? (
        <input
          ref={inputRef}
          className="wf-name__input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(name);
              setEditing(false);
            }
          }}
          placeholder={placeholder}
        />
      ) : (
        <button
          className="wf-name__button"
          onClick={() => setEditing(true)}
          type="button"
          aria-label="Rename workflow"
        >
          {name || placeholder}
        </button>
      )}
      {isDirty && (
        <span className="wf-name__dirty" data-testid="dirty-dot" aria-label="Unsaved changes">
          •
        </span>
      )}
    </div>
  );
}
