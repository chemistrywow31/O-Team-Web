import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Workflow } from "@o-team/shared";
import { useWorkflowStore } from "../../stores/workflowStore";
import { toast } from "../../lib/toast";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { WorkflowListItem } from "./WorkflowListItem";
import "./WorkflowBrowserPanel.css";

/** Props for WorkflowBrowserPanel. */
interface WorkflowBrowserPanelProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (workflowId: string) => void;
}

/** Pending action waiting for unsaved-changes confirmation. */
type PendingAction =
  | { type: "open"; workflow: Workflow }
  | { type: "useTemplate"; template: Workflow }
  | null;

/**
 * WorkflowBrowserPanel renders a dropdown drawer below the Toolbar
 * with two tabs: Workflows and Templates.
 *
 * Fetches both lists when opened. Delegates navigation and loading
 * to existing store actions and the onNavigate callback.
 */
export function WorkflowBrowserPanel({ open, onClose, onNavigate }: WorkflowBrowserPanelProps): JSX.Element | null {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<"workflows" | "templates">("workflows");
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [templates, setTemplates] = useState<Workflow[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Unsaved-changes confirm dialog state.
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false);
  const pendingActionRef = useRef<PendingAction>(null);

  // Delete confirm dialog state.
  const [workflowToDelete, setWorkflowToDelete] = useState<Workflow | null>(null);

  // Fetch both lists when panel opens
  useEffect(() => {
    if (!open) return;
    setIsLoading(true);
    const store = useWorkflowStore.getState();
    Promise.all([
      store.fetchWorkflowList(false),
      store.fetchWorkflowList(true),
    ])
      .then(([wfs, tmps]) => {
        setWorkflows(wfs);
        setTemplates(tmps);
      })
      .catch(() => {
        toast.error("Failed to load workflows");
      })
      .finally(() => setIsLoading(false));
  }, [open]);

  /** Executes the pending action after unsaved-changes was confirmed. */
  const executePendingAction = useCallback((): void => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!action) return;
    if (action.type === "open") {
      onClose();
      onNavigate(action.workflow._id);
    } else if (action.type === "useTemplate") {
      useWorkflowStore.getState().loadFromTemplate(action.template);
      onClose();
      onNavigate("");
    }
  }, [onClose, onNavigate]);

  /** If dirty, show confirm dialog and store the pending action; otherwise proceed directly. */
  const withDirtyGuard = useCallback(
    (action: NonNullable<PendingAction>): void => {
      const { isDirty } = useWorkflowStore.getState();
      if (!isDirty) {
        pendingActionRef.current = action;
        executePendingAction();
        return;
      }
      pendingActionRef.current = action;
      setShowUnsavedConfirm(true);
    },
    [executePendingAction],
  );

  /** Open an existing workflow by navigating to /canvas/:id. */
  const handleOpen = useCallback(
    (workflow: Workflow) => {
      withDirtyGuard({ type: "open", workflow });
    },
    [withDirtyGuard],
  );

  /** Load a template's nodes/edges as a new unsaved workflow. */
  const handleUseTemplate = useCallback(
    (template: Workflow) => {
      withDirtyGuard({ type: "useTemplate", template });
    },
    [withDirtyGuard],
  );

  /** Delete a workflow or template. */
  const handleDelete = useCallback((workflow: Workflow) => {
    setWorkflowToDelete(workflow);
  }, []);

  const handleDeleteConfirmed = async (): Promise<void> => {
    const workflow = workflowToDelete;
    setWorkflowToDelete(null);
    if (!workflow) return;
    try {
      await useWorkflowStore.getState().deleteWorkflowById(workflow._id);
      // Remove from local list
      if (workflow.isTemplate) {
        setTemplates((prev) => prev.filter((w) => w._id !== workflow._id));
      } else {
        setWorkflows((prev) => prev.filter((w) => w._id !== workflow._id));
      }
      toast.success(t("browser.deleted", { name: workflow.name }));
      // If the deleted workflow was the currently loaded one, navigate to /canvas
      const { currentWorkflow } = useWorkflowStore.getState();
      if (!currentWorkflow) {
        onNavigate("");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast.error(t("browser.deleteFailed", { error: msg }));
    }
  };

  if (!open) return null;

  const items = activeTab === "workflows" ? workflows : templates;
  const emptyMsg = activeTab === "workflows" ? t("browser.noWorkflows") : t("browser.noTemplates");
  const mode = activeTab === "workflows" ? "workflow" : "template";
  const onItemAction = activeTab === "workflows" ? handleOpen : handleUseTemplate;

  return (
    <>
      <div className="wf-browser" data-testid="workflow-browser-panel">
        <div className="wf-browser__header">
          <div className="wf-browser__tabs" role="tablist">
            <button
              className={`wf-browser__tab ${activeTab === "workflows" ? "wf-browser__tab--active" : ""}`}
              onClick={() => setActiveTab("workflows")}
              role="tab"
              aria-selected={activeTab === "workflows"}
              data-testid="tab-workflows"
            >
              {t("browser.workflows")}
            </button>
            <button
              className={`wf-browser__tab ${activeTab === "templates" ? "wf-browser__tab--active" : ""}`}
              onClick={() => setActiveTab("templates")}
              role="tab"
              aria-selected={activeTab === "templates"}
              data-testid="tab-templates"
            >
              {t("browser.templates")}
            </button>
          </div>
          <button
            className="wf-browser__close"
            onClick={onClose}
            aria-label={t("common.close")}
            data-testid="browser-close"
          >
            &times;
          </button>
        </div>
        <div className="wf-browser__list" role="tabpanel">
          {isLoading && <p className="wf-browser__empty">{t("common.loading")}</p>}
          {!isLoading && items.length === 0 && (
            <p className="wf-browser__empty">{emptyMsg}</p>
          )}
          {!isLoading &&
            items.map((item) => (
              <WorkflowListItem
                key={item._id}
                workflow={item}
                mode={mode}
                onOpen={onItemAction}
                onDelete={handleDelete}
              />
            ))}
        </div>
      </div>

      <ConfirmDialog
        open={showUnsavedConfirm}
        title={t("browser.unsavedChanges")}
        message={t("browser.unsavedChanges")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        variant="default"
        onConfirm={() => {
          setShowUnsavedConfirm(false);
          executePendingAction();
        }}
        onCancel={() => {
          setShowUnsavedConfirm(false);
          pendingActionRef.current = null;
        }}
      />

      <ConfirmDialog
        open={workflowToDelete !== null}
        title={t("browser.deleteConfirm", { name: workflowToDelete?.name ?? "" })}
        message={t("browser.deleteConfirm", { name: workflowToDelete?.name ?? "" })}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        variant="destructive"
        onConfirm={() => void handleDeleteConfirmed()}
        onCancel={() => setWorkflowToDelete(null)}
      />
    </>
  );
}
