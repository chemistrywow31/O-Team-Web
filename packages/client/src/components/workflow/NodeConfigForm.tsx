import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FileNode, EffortLevel } from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import { useUIStore } from "../../stores/uiStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useTeamStore } from "../../stores/teamStore";
import { TagInput } from "../canvas/TagInput";
import { FileTree } from "../workspace/FileTree";
import type { FileSelection } from "../workspace/FileTree";
import { fetchDirectoryTree } from "../../lib/workspace-api";
import { isPromptNode } from "./PromptNode";
import "./NodeConfigForm.css";

const MODEL_SUGGESTIONS = [
  "claude-opus-4-7",
  "claude-sonnet-4-6",
  "claude-haiku-4-5-20251001",
];

/**
 * NodeConfigForm — inline node config form rendered inside the right panel.
 *
 * Adapts to node kind:
 *   - Team node: full config including advanced (command, dirs, paths)
 *   - Prompt node: streamlined — label, prompt, model, effort, auto-continue
 *
 * No positioning of its own — the parent panel controls layout.
 */
export function NodeConfigForm({ nodeId }: { nodeId: string }): JSX.Element {
  const { t } = useTranslation();
  const nodes = useWorkflowStore((s) => s.nodes);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const updateNodeLabel = useWorkflowStore((s) => s.updateNodeLabel);
  const isGenerating = useWorkflowStore((s) => s.isGenerating);
  const generateNodePrompt = useWorkflowStore((s) => s.generateNodePrompt);
  const teams = useTeamStore((s) => s.teams);
  const openFloatingPreview = useUIStore((s) => s.openFloatingPreview);
  const selectNode = useUIStore((s) => s.selectNode);

  const node = nodes.find((n) => n.id === nodeId);

  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [tree, setTree] = useState<FileNode[]>([]);
  const [isTreeLoading, setIsTreeLoading] = useState(false);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);

  const isPrompt = node ? isPromptNode(node) : false;
  const teamFsPath: string | null = node && !isPrompt
    ? (teams.find((t) => t._id === node.teamId)?.fsPath
        || (node.config.workingDir.trim() ? node.config.workingDir.trim() : null))
    : null;

  const autoResizePrompt = useCallback(() => {
    const el = promptRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 360)}px`;
  }, []);

  useEffect(() => {
    autoResizePrompt();
  }, [node?.config.prompt, autoResizePrompt]);

  useEffect(() => {
    setSelectedFilePath(null);
  }, [nodeId]);

  useEffect(() => {
    if (!teamFsPath || !showPreview) {
      setTree([]);
      return;
    }
    setIsTreeLoading(true);
    fetchDirectoryTree(teamFsPath)
      .then((data) => setTree(data))
      .catch(() => setTree([]))
      .finally(() => setIsTreeLoading(false));
  }, [teamFsPath, showPreview]);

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

  if (!node) return <div />;

  return (
    <div className="node-config" data-testid="config-panel">
      <div className="node-config__head">
        <div className="node-config__head-left">
          <span className={`node-config__kind node-config__kind--${isPrompt ? "prompt" : "team"}`}>
            {isPrompt ? t("workflow.promptNodeKind") : t("workflow.teamNodeKind")}
          </span>
          {!isPrompt && <span className="node-config__slug">{node.teamSlug}</span>}
        </div>
        <button
          className="node-config__close"
          onClick={() => selectNode(null)}
          aria-label={t("common.close")}
          type="button"
        >
          &times;
        </button>
      </div>

      <div className="node-config__body">
        <label className="node-config__field">
          <span className="node-config__label">{t("canvas.label")}</span>
          <input
            type="text"
            className="node-config__input"
            value={node.label}
            onChange={(e) => updateNodeLabel(nodeId, e.target.value)}
            data-testid="node-label-input"
          />
        </label>

        <label className="node-config__field">
          <span className="node-config__label">
            {t("canvas.prompt")}
            <span className="node-config__helper-inline">{t("canvas.promptHelper")}</span>
          </span>
          <textarea
            ref={promptRef}
            className="node-config__textarea"
            value={node.config.prompt ?? ""}
            onChange={(e) => {
              updateNodeConfig(nodeId, { prompt: e.target.value });
              autoResizePrompt();
            }}
            placeholder={t("canvas.promptPlaceholder")}
            rows={3}
          />
          {!isPrompt && (
            <button
              type="button"
              className="node-config__generate"
              onClick={() => void generateNodePrompt(nodeId)}
              disabled={isGenerating}
              title={t("canvas.generatePromptTooltip")}
              data-testid="generate-prompt-btn"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 2l1.5 3.5L13 7l-3.5 1.5L8 12 6.5 8.5 3 7l3.5-1.5L8 2z" />
              </svg>
              {isGenerating ? t("canvas.generating") : t("canvas.generatePrompt")}
            </button>
          )}
        </label>

        <div className="node-config__row">
          <label className="node-config__field node-config__field--half">
            <span className="node-config__label">{t("canvas.model")}</span>
            <input
              type="text"
              className="node-config__input"
              list="node-model-suggestions"
              value={node.config.model ?? ""}
              onChange={(e) => updateNodeConfig(nodeId, { model: e.target.value || undefined })}
              placeholder={t("canvas.modelDefaultPlaceholder")}
              data-testid="node-model-input"
            />
            <datalist id="node-model-suggestions">
              {MODEL_SUGGESTIONS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <label className="node-config__field node-config__field--half">
            <span className="node-config__label">{t("canvas.effort")}</span>
            <select
              className="node-config__input"
              value={node.config.effort ?? ""}
              onChange={(e) => updateNodeConfig(nodeId, { effort: (e.target.value as EffortLevel) || undefined })}
              data-testid="node-effort-select"
            >
              <option value="">{t("canvas.effortDefault")}</option>
              {EFFORT_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="node-config__toggle">
          <input
            type="checkbox"
            checked={node.config.autoProceed}
            onChange={(e) => updateNodeConfig(nodeId, { autoProceed: e.target.checked })}
            data-testid="auto-proceed-toggle"
          />
          <span className="node-config__toggle-track" />
          <span className="node-config__toggle-label">
            {t("workflow.autoContinue")}
            <span className="node-config__toggle-hint">{t("workflow.autoContinueHint")}</span>
          </span>
        </label>

        {!isPrompt && (
          <>
            <button
              type="button"
              className={`node-config__section-toggle${showAdvanced ? " node-config__section-toggle--open" : ""}`}
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              data-testid="advanced-toggle"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <polygon points="5,4 11,8 5,12" />
              </svg>
              {t("canvas.advancedConfig")}
            </button>

            {showAdvanced && (
              <div className="node-config__advanced">
                <label className="node-config__field">
                  <span className="node-config__label">{t("canvas.command")}</span>
                  <input
                    type="text"
                    className="node-config__input node-config__input--mono"
                    value={node.config.command}
                    onChange={(e) => updateNodeConfig(nodeId, { command: e.target.value })}
                    placeholder={t("canvas.commandPlaceholder")}
                  />
                  <span className="node-config__helper">{t("canvas.commandOverrideHint")}</span>
                </label>

                <label className="node-config__field">
                  <span className="node-config__label">{t("canvas.workingDirectory")}</span>
                  <input
                    type="text"
                    className="node-config__input node-config__input--mono"
                    value={node.config.workingDir}
                    onChange={(e) => updateNodeConfig(nodeId, { workingDir: e.target.value })}
                    placeholder={t("canvas.workingDirPlaceholder")}
                  />
                </label>

                <div className="node-config__field">
                  <span className="node-config__label">{t("canvas.readPaths")}</span>
                  <TagInput
                    tags={node.config.readPaths}
                    onChange={(readPaths) => updateNodeConfig(nodeId, { readPaths })}
                    placeholder={t("canvas.addReadPath")}
                  />
                </div>

                <div className="node-config__field">
                  <span className="node-config__label">{t("canvas.writePaths")}</span>
                  <TagInput
                    tags={node.config.writePaths}
                    onChange={(writePaths) => updateNodeConfig(nodeId, { writePaths })}
                    placeholder={t("canvas.addWritePath")}
                  />
                </div>
              </div>
            )}

            {teamFsPath && (
              <>
                <button
                  type="button"
                  className={`node-config__section-toggle${showPreview ? " node-config__section-toggle--open" : ""}`}
                  onClick={() => setShowPreview((v) => !v)}
                  aria-expanded={showPreview}
                  data-testid="preview-toggle"
                >
                  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <polygon points="5,4 11,8 5,12" />
                  </svg>
                  {t("canvas.filePreview")}
                </button>
                {showPreview && (
                  <div className="node-config__preview" data-testid="config-panel-preview">
                    {isTreeLoading && (
                      <div className="node-config__preview-empty">{t("workspace.loadingWorkspace")}</div>
                    )}
                    {!isTreeLoading && tree.length === 0 && (
                      <div className="node-config__preview-empty">{t("workspace.noFiles")}</div>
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
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
