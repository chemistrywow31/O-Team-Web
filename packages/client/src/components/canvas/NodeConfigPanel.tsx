import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { FileNode, EffortLevel } from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import { useUIStore } from "../../stores/uiStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useTeamStore } from "../../stores/teamStore";
import { TagInput } from "./TagInput";
import { StepRefPicker } from "./StepRefPicker";
import { FileTree } from "../workspace/FileTree";
import type { FileSelection } from "../workspace/FileTree";
import { fetchDirectoryTree } from "../../lib/workspace-api";
import "./NodeConfigPanel.css";

const MODEL_SUGGESTIONS = [
  "claude-opus-4-7",
  "claude-sonnet-4-6",
  "claude-haiku-4-5-20251001",
];

/**
 * NodeConfigPanel renders a right-side overlay panel for the selected node.
 *
 * Primary fields: Label, Auto Proceed.
 * Advanced (hidden): command, workingDir, readPaths, writePaths.
 * File preview section: shows file tree; clicking a file opens the floating preview.
 */
export function NodeConfigPanel(): JSX.Element | null {
  const { t } = useTranslation();
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);
  const selectNode = useUIStore((s) => s.selectNode);
  const openFloatingPreview = useUIStore((s) => s.openFloatingPreview);
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const updateNodes = useWorkflowStore((s) => s.updateNodes);
  const isGenerating = useWorkflowStore((s) => s.isGenerating);
  const generateNodePrompt = useWorkflowStore((s) => s.generateNodePrompt);
  const teams = useTeamStore((s) => s.teams);

  const node = nodes.find((n) => n.id === selectedNodeId);
  const nodeIndex = node ? nodes.findIndex((n) => n.id === node.id) : -1;
  const priorNodes = nodeIndex > 0 ? nodes.slice(0, nodeIndex) : [];

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showStepPicker, setShowStepPicker] = useState(false);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  // File tree state for directory preview
  const [tree, setTree] = useState<FileNode[]>([]);
  const [isTreeLoading, setIsTreeLoading] = useState(false);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);

  // Resolve the team's fsPath for the file preview section.
  const teamFsPath: string | null = node
    ? (teams.find((t) => t._id === node.teamId)?.fsPath
        || (node.config.workingDir.trim() ? node.config.workingDir.trim() : null))
    : null;

  const isOpen = !!selectedNodeId && !!node;

  // Load directory tree when teamFsPath changes and preview is open
  useEffect(() => {
    if (!teamFsPath || !showPreview) {
      setTree([]);
      return;
    }
    setIsTreeLoading(true);
    fetchDirectoryTree(teamFsPath)
      .then((data) => {
        setTree(data);
      })
      .catch(() => {
        setTree([]);
      })
      .finally(() => {
        setIsTreeLoading(false);
      });
  }, [teamFsPath, showPreview]);

  // Reset tree state when node changes
  useEffect(() => {
    setSelectedFilePath(null);
  }, [selectedNodeId]);

  // Auto-resize prompt textarea based on content
  const autoResizePrompt = useCallback(() => {
    const el = promptRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 300)}px`;
  }, []);

  // Sync auto-resize when node changes (new content loaded)
  useEffect(() => {
    autoResizePrompt();
  }, [node?.config.prompt, autoResizePrompt]);

  // Close the step-ref picker whenever we switch to a different node
  useEffect(() => {
    setShowStepPicker(false);
  }, [selectedNodeId]);

  const insertStepRef = useCallback(
    (token: string): void => {
      if (!selectedNodeId || !node) return;
      const el = promptRef.current;
      const current = node.config.prompt ?? "";
      if (!el) {
        updateNodeConfig(selectedNodeId, { prompt: current + token });
        setShowStepPicker(false);
        return;
      }
      const start = el.selectionStart ?? current.length;
      const end = el.selectionEnd ?? current.length;
      const before = current.slice(0, start);
      const after = current.slice(end);
      const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
      const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
      const insertion = `${needsLeadingSpace ? " " : ""}${token}${needsTrailingSpace ? " " : ""}`;
      const next = before + insertion + after;
      updateNodeConfig(selectedNodeId, { prompt: next });
      setShowStepPicker(false);
      requestAnimationFrame(() => {
        const target = promptRef.current;
        if (!target) return;
        const caret = start + insertion.length;
        target.focus();
        target.setSelectionRange(caret, caret);
        autoResizePrompt();
      });
    },
    [selectedNodeId, node, updateNodeConfig, autoResizePrompt]
  );

  const handleLabelChange = (label: string): void => {
    if (!selectedNodeId) return;
    const updatedNodes = nodes.map((n) =>
      n.id === selectedNodeId ? { ...n, label } : n
    );
    updateNodes(updatedNodes);
  };

  const handleFileSelect = useCallback(
    (file: FileSelection) => {
      if (!teamFsPath) return;
      setSelectedFilePath(file.path);
      const base = teamFsPath.endsWith("/") ? teamFsPath : `${teamFsPath}/`;
      openFloatingPreview({
        fileName: file.name,
        absolutePath: `${base}${file.path}`,
      });
    },
    [teamFsPath, openFloatingPreview],
  );

  return (
    <div
      className={`config-panel ${isOpen ? "config-panel--open" : ""}`}
      data-testid="config-panel"
      aria-expanded={isOpen}
    >
      {isOpen && node && (
        <>
          <div className="config-panel__header">
            <span className="config-panel__title">{t("canvas.nodeConfig")}</span>
            <button
              className="config-panel__close"
              onClick={() => selectNode(null)}
              aria-label={t("common.close")}
            >
              &times;
            </button>
          </div>
          <div className="config-panel__body">
            {/* Label */}
            <div className="config-panel__field">
              <label className="config-panel__label">{t("canvas.label")}</label>
              <input
                type="text"
                className="config-panel__input"
                value={node.label}
                onChange={(e) => handleLabelChange(e.target.value)}
              />
            </div>

            {/* Default Prompt */}
            <div className="config-panel__field config-panel__field--prompt">
              <div className="config-panel__prompt-header">
                <label className="config-panel__label">{t("canvas.prompt")}</label>
                <div className="config-panel__prompt-toolbar">
                  <button
                    type="button"
                    className="config-panel__prompt-tool"
                    onClick={() => setShowStepPicker((v) => !v)}
                    title={t("canvas.insertStepRefTitle")}
                    aria-haspopup="dialog"
                    aria-expanded={showStepPicker}
                    data-testid="insert-step-ref-btn"
                  >
                    {t("canvas.insertStepRef")}
                  </button>
                </div>
                {showStepPicker && (
                  <StepRefPicker
                    priorNodes={priorNodes}
                    onPick={insertStepRef}
                    onClose={() => setShowStepPicker(false)}
                  />
                )}
              </div>
              <textarea
                ref={promptRef}
                className="config-panel__textarea"
                value={node.config.prompt ?? ""}
                onChange={(e) => {
                  updateNodeConfig(selectedNodeId, { prompt: e.target.value });
                  autoResizePrompt();
                }}
                placeholder={t("canvas.promptPlaceholder")}
                rows={3}
              />
              <span className="config-panel__helper">{t("canvas.promptHelper")}</span>
              <button
                type="button"
                className="config-panel__generate-btn"
                onClick={() => void generateNodePrompt(selectedNodeId)}
                disabled={isGenerating}
                data-testid="generate-prompt-btn"
                title={t("canvas.generatePromptTooltip")}
              >
                {isGenerating ? t("canvas.generating") : t("canvas.generatePrompt")}
              </button>
            </div>

            {/* Model & Effort */}
            <div className="config-panel__field config-panel__row">
              <div className="config-panel__col">
                <label className="config-panel__label" htmlFor="node-model-input">
                  {t("canvas.model")}
                </label>
                <input
                  id="node-model-input"
                  type="text"
                  className="config-panel__input"
                  list="node-model-suggestions"
                  value={node.config.model ?? ""}
                  onChange={(e) =>
                    updateNodeConfig(selectedNodeId, {
                      model: e.target.value || undefined,
                    })
                  }
                  placeholder={t("canvas.modelDefaultPlaceholder")}
                  data-testid="node-model-input"
                />
                <datalist id="node-model-suggestions">
                  {MODEL_SUGGESTIONS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
              <div className="config-panel__col">
                <label className="config-panel__label" htmlFor="node-effort-select">
                  {t("canvas.effort")}
                </label>
                <select
                  id="node-effort-select"
                  className="config-panel__input"
                  value={node.config.effort ?? ""}
                  onChange={(e) =>
                    updateNodeConfig(selectedNodeId, {
                      effort: (e.target.value as EffortLevel) || undefined,
                    })
                  }
                  data-testid="node-effort-select"
                >
                  <option value="">{t("canvas.effortDefault")}</option>
                  {EFFORT_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Auto Proceed */}
            <div className="config-panel__field">
              <div className="config-panel__toggle">
                <label className="config-panel__switch">
                  <input
                    type="checkbox"
                    checked={node.config.autoProceed}
                    onChange={(e) =>
                      updateNodeConfig(selectedNodeId, { autoProceed: e.target.checked })
                    }
                    data-testid="auto-proceed-toggle"
                  />
                  <span className="config-panel__switch-track" />
                </label>
                <span className="config-panel__label" style={{ marginBottom: 0 }}>
                  {t("canvas.autoProceed")}
                </span>
              </div>
            </div>

            {/* Advanced Toggle */}
            <div className="config-panel__field">
              <button
                type="button"
                className="config-panel__advanced-toggle"
                onClick={() => setShowAdvanced(!showAdvanced)}
                data-testid="advanced-toggle"
                aria-expanded={showAdvanced}
              >
                <span className={`config-panel__advanced-arrow${showAdvanced ? " config-panel__advanced-arrow--open" : ""}`}>
                  &#9658;
                </span>
                {t("canvas.advancedConfig")}
              </button>
            </div>

            {/* Advanced Section — smooth collapse via CSS */}
            <div
              className={`config-panel__advanced-section${showAdvanced ? " config-panel__advanced-section--open" : ""}`}
              aria-hidden={!showAdvanced}
            >
              {/* Command */}
              <div className="config-panel__field">
                <label className="config-panel__label">{t("canvas.command")}</label>
                <input
                  type="text"
                  className="config-panel__input config-panel__input--mono"
                  value={node.config.command}
                  onChange={(e) => updateNodeConfig(selectedNodeId, { command: e.target.value })}
                  placeholder={t("canvas.commandPlaceholder")}
                />
                <span className="config-panel__helper">{t("canvas.commandOverrideHint")}</span>
              </div>

              {/* Working Directory */}
              <div className="config-panel__field">
                <label className="config-panel__label">{t("canvas.workingDirectory")}</label>
                <input
                  type="text"
                  className="config-panel__input config-panel__input--mono"
                  value={node.config.workingDir}
                  onChange={(e) => updateNodeConfig(selectedNodeId, { workingDir: e.target.value })}
                  placeholder={t("canvas.workingDirPlaceholder")}
                />
              </div>

              {/* Read Paths */}
              <div className="config-panel__field">
                <label className="config-panel__label">{t("canvas.readPaths")}</label>
                <TagInput
                  tags={node.config.readPaths}
                  onChange={(readPaths) => updateNodeConfig(selectedNodeId, { readPaths })}
                  placeholder={t("canvas.addReadPath")}
                />
              </div>

              {/* Write Paths */}
              <div className="config-panel__field">
                <label className="config-panel__label">{t("canvas.writePaths")}</label>
                <TagInput
                  tags={node.config.writePaths}
                  onChange={(writePaths) => updateNodeConfig(selectedNodeId, { writePaths })}
                  placeholder={t("canvas.addWritePath")}
                />
              </div>
            </div>

            {/* File Preview Section */}
            {teamFsPath ? (
              <div className="config-panel__field">
                <button
                  type="button"
                  className="config-panel__advanced-toggle"
                  onClick={() => setShowPreview(!showPreview)}
                  data-testid="preview-toggle"
                >
                  <span className="config-panel__advanced-arrow">{showPreview ? "\u25BC" : "\u25B6"}</span>
                  {t("canvas.filePreview")}
                </button>
              </div>
            ) : null}
            {teamFsPath && showPreview && (
              <div className="config-panel__preview" data-testid="config-panel-preview">
                {isTreeLoading && (
                  <div className="config-panel__preview-placeholder">
                    {t("workspace.loadingWorkspace")}
                  </div>
                )}
                {!isTreeLoading && tree.length === 0 && (
                  <div className="config-panel__preview-placeholder">
                    {t("workspace.noFiles")}
                  </div>
                )}
                {!isTreeLoading && tree.length > 0 && (
                  <FileTree
                    tree={tree}
                    selectedPath={selectedFilePath}
                    onSelectFile={handleFileSelect}
                  />
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
