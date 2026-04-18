import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type {
  PromptChain,
  PromptChainDetail,
  ChainStep,
  EffortLevel,
  ChainValidationMessage,
} from "@o-team/shared";
import { EFFORT_LEVELS, computeStepId, extractNodeRefs } from "@o-team/shared";
import {
  fetchChains,
  fetchChain,
  createChain,
  updateChain,
  deleteChain,
  chainDownloadUrl,
  runChain,
} from "../lib/chains-api";
import { ApiError } from "../lib/api-client";
import { useUIStore } from "../stores/uiStore";
import { ChainImportDialog } from "../components/chains/ChainImportDialog";
import "./ChainsPage.css";

const MODEL_SUGGESTIONS = [
  "claude-opus-4-7",
  "claude-sonnet-4-6",
  "claude-haiku-4-5-20251001",
];

function emptyStep(): ChainStep {
  return { title: "", prompt: "" };
}

export function ChainsPage(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isRunning, setIsRunning] = useState(false);
  const [chains, setChains] = useState<PromptChain[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PromptChainDetail | null>(null);

  const [editName, setEditName] = useState("");
  const [editSteps, setEditSteps] = useState<ChainStep[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [refMenuOpenFor, setRefMenuOpenFor] = useState<number | null>(null);
  const [serverIssues, setServerIssues] = useState<ChainValidationMessage[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const textareaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});

  const addToast = useUIStore((s) => s.addToast);

  const stepIds = useMemo(
    () => editSteps.map((s, i) => computeStepId(i, s.title)),
    [editSteps],
  );

  const loadList = useCallback(async () => {
    try {
      const list = await fetchChains();
      setChains(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      addToast({ type: "error", message: t("chains.loadFailed", { message }) });
    }
  }, [addToast, t]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = async (id: string) => {
    try {
      const d = await fetchChain(id);
      setDetail(d);
      setEditName(d.name);
      setEditSteps(d.steps.length > 0 ? d.steps : [emptyStep()]);
      setIsDirty(false);
      setIsNew(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      addToast({ type: "error", message: t("chains.loadFailed", { message }) });
    }
  };

  const handleSelect = (id: string) => {
    if (isDirty && !confirm(t("chains.unsavedPrompt"))) return;
    setSelectedId(id);
    void loadDetail(id);
  };

  const handleNew = () => {
    if (isDirty && !confirm(t("chains.unsavedPrompt"))) return;
    setSelectedId(null);
    setDetail(null);
    setIsNew(true);
    setEditName("");
    setEditSteps([emptyStep()]);
    setIsDirty(true);
  };

  const markDirty = () => {
    setIsDirty(true);
    if (serverIssues.length > 0) setServerIssues([]);
  };

  const updateStep = (idx: number, patch: Partial<ChainStep>) => {
    setEditSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
    markDirty();
  };

  const addStep = () => {
    setEditSteps((prev) => [...prev, emptyStep()]);
    markDirty();
  };

  const removeStep = (idx: number) => {
    setEditSteps((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
    markDirty();
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    setEditSteps((prev) => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
    markDirty();
  };

  const insertRefAtCaret = (stepIdx: number, refId: string) => {
    const ta = textareaRefs.current[stepIdx];
    const token = `{{node:${refId}}}`;
    if (ta) {
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      const next = ta.value.slice(0, start) + token + ta.value.slice(end);
      updateStep(stepIdx, { prompt: next });
      requestAnimationFrame(() => {
        ta.focus();
        const caret = start + token.length;
        ta.setSelectionRange(caret, caret);
      });
    } else {
      // Functional update — avoids stale-closure reads of editSteps[stepIdx].
      setEditSteps((prev) =>
        prev.map((s, i) =>
          i === stepIdx ? { ...s, prompt: (s.prompt ?? "") + token } : s,
        ),
      );
      markDirty();
    }
    setRefMenuOpenFor(null);
  };

  const handleSave = async () => {
    const name = editName.trim();
    if (!name) {
      addToast({ type: "error", message: t("chains.nameRequired") });
      return;
    }
    const cleaned = editSteps.filter((s) => s.prompt.trim().length > 0);
    if (cleaned.length === 0) {
      addToast({ type: "error", message: t("chains.atLeastOneStep") });
      return;
    }

    setIsSaving(true);
    setServerIssues([]);
    try {
      let saved: PromptChainDetail;
      if (isNew || !selectedId) {
        saved = await createChain(name, cleaned);
        setIsNew(false);
        setSelectedId(saved._id);
      } else {
        saved = await updateChain(selectedId, name, cleaned);
      }
      setDetail(saved);
      setEditName(saved.name);
      setEditSteps(saved.steps.length > 0 ? saved.steps : [emptyStep()]);
      setIsDirty(false);
      await loadList();
      addToast({ type: "success", message: t("chains.saved") });
    } catch (err) {
      if (err instanceof ApiError && err.code === "CHAIN_VALIDATION_FAILED") {
        const issues = Array.isArray(err.details)
          ? (err.details as ChainValidationMessage[])
          : [];
        setServerIssues(issues);
        addToast({ type: "error", message: t("chains.validationBlocked") });
      } else {
        const message = err instanceof Error ? err.message : String(err);
        addToast({
          type: "error",
          message: t("chains.saveFailed", { message }),
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleRun = async () => {
    if (!selectedId || isDirty) {
      if (isDirty) {
        addToast({ type: "error", message: t("chains.runSaveFirst") });
      }
      return;
    }
    setIsRunning(true);
    try {
      const run = await runChain(selectedId, "full-auto");
      addToast({ type: "success", message: t("chains.runStarted") });
      navigate(`/runs/${run.runId}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      addToast({ type: "error", message: t("chains.runFailed", { message }) });
    } finally {
      setIsRunning(false);
    }
  };

  const handleImported = async (chain: PromptChainDetail) => {
    await loadList();
    setSelectedId(chain._id);
    setDetail(chain);
    setEditName(chain.name);
    setEditSteps(chain.steps.length > 0 ? chain.steps : [emptyStep()]);
    setIsNew(false);
    setIsDirty(false);
    addToast({ type: "success", message: t("chains.importCreated") });
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    if (!confirm(t("chains.confirmDelete"))) return;
    try {
      await deleteChain(selectedId);
      setSelectedId(null);
      setDetail(null);
      setEditName("");
      setEditSteps([]);
      setIsDirty(false);
      setIsNew(false);
      await loadList();
      addToast({ type: "success", message: t("chains.deleted") });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      addToast({ type: "error", message: t("chains.deleteFailed", { message }) });
    }
  };

  const copyStepId = async (id: string) => {
    const token = `{{node:${id}}}`;
    try {
      await navigator.clipboard?.writeText(token);
      addToast({ type: "info", message: t("chains.refCopied", { id }) });
    } catch {
      // Clipboard unavailable — silently ignore
    }
  };

  const isEditing = isNew || selectedId !== null;

  return (
    <div className="chains-page">
      <div className="chains-page__header">
        <div>
          <h1 className="chains-page__title">{t("chains.title")}</h1>
          <div className="chains-page__subtitle">{t("chains.subtitle")}</div>
        </div>
        <div className="chains-page__actions">
          <button
            className="chains-page__secondary-btn"
            onClick={() => setIsImportOpen(true)}
          >
            {t("chains.importYaml")}
          </button>
          <button className="chains-page__new-btn" onClick={handleNew}>
            {t("chains.newChain")}
          </button>
        </div>
      </div>

      <div className="chains-page__layout">
        <aside className="chains-list" aria-label={t("chains.listLabel")}>
          {chains.length === 0 ? (
            <div className="chains-list__empty">{t("chains.emptyList")}</div>
          ) : (
            chains.map((c) => (
              <button
                key={c._id}
                type="button"
                className={`chains-list__item ${selectedId === c._id ? "is-active" : ""}`}
                onClick={() => handleSelect(c._id)}
              >
                <div className="chains-list__item-name">{c.name}</div>
                <div className="chains-list__item-meta">
                  {t("chains.stepCount", { count: c.stepCount })} · {c.slug}
                </div>
              </button>
            ))
          )}
        </aside>

        <section className="chain-editor">
          {!isEditing ? (
            <div className="chain-editor__placeholder">
              {t("chains.selectOrCreate")}
            </div>
          ) : (
            <>
              <div className="chain-editor__name-row">
                <input
                  className="chain-editor__name"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    markDirty();
                  }}
                  placeholder={t("chains.namePlaceholder")}
                />
                <div className="chain-editor__actions">
                  {!isNew && detail && (
                    <a
                      className="chain-editor__btn"
                      href={chainDownloadUrl(detail._id)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t("chains.downloadMd")}
                    </a>
                  )}
                  {!isNew && selectedId && (
                    <button
                      type="button"
                      className="chain-editor__btn is-run"
                      onClick={() => void handleRun()}
                      disabled={isRunning || isDirty}
                      title={isDirty ? t("chains.runSaveFirst") : undefined}
                    >
                      {isRunning ? t("common.loading") : t("chains.runChain")}
                    </button>
                  )}
                  {!isNew && selectedId && (
                    <button
                      type="button"
                      className="chain-editor__btn is-danger"
                      onClick={() => void handleDelete()}
                    >
                      {t("common.delete")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="chain-editor__btn is-primary"
                    onClick={() => void handleSave()}
                    disabled={isSaving || !isDirty}
                  >
                    {isSaving ? t("common.loading") : t("common.save")}
                  </button>
                </div>
              </div>

              <div className="chain-steps">
                {editSteps.map((step, idx) => {
                  const stepId = stepIds[idx];
                  const refs = extractNodeRefs(step.prompt);
                  const allIds = new Set(stepIds);
                  const priorIds = stepIds.slice(0, idx);
                  return (
                    <div key={idx} className="chain-step">
                      <div className="chain-step__header">
                        <span className="chain-step__index">{idx + 1}</span>
                        <input
                          className="chain-step__title-input"
                          value={step.title}
                          onChange={(e) => updateStep(idx, { title: e.target.value })}
                          placeholder={t("chains.stepTitlePlaceholder", {
                            index: idx + 1,
                          })}
                        />
                        <button
                          type="button"
                          className="chain-step__id-badge"
                          aria-label={t("chains.copyRef", { id: stepId })}
                          title={t("chains.copyRef", { id: stepId })}
                          onClick={() => void copyStepId(stepId)}
                        >
                          {stepId}
                        </button>
                        <button
                          type="button"
                          className="chain-step__icon-btn"
                          aria-label={t("chains.moveUp")}
                          disabled={idx === 0}
                          onClick={() => moveStep(idx, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="chain-step__icon-btn"
                          aria-label={t("chains.moveDown")}
                          disabled={idx === editSteps.length - 1}
                          onClick={() => moveStep(idx, 1)}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="chain-step__icon-btn is-danger"
                          aria-label={t("chains.removeStep")}
                          disabled={editSteps.length <= 1}
                          onClick={() => removeStep(idx)}
                        >
                          ×
                        </button>
                      </div>

                      <div className="chain-step__config">
                        <label className="chain-step__field">
                          <span className="chain-step__field-label">
                            {t("chains.model")}
                          </span>
                          <input
                            className="chain-step__field-input"
                            list={`chain-models-${idx}`}
                            value={step.model ?? ""}
                            onChange={(e) =>
                              updateStep(idx, {
                                model: e.target.value || undefined,
                              })
                            }
                            placeholder={t("chains.modelDefaultPlaceholder")}
                          />
                          <datalist id={`chain-models-${idx}`}>
                            {MODEL_SUGGESTIONS.map((m) => (
                              <option key={m} value={m} />
                            ))}
                          </datalist>
                        </label>
                        <label className="chain-step__field">
                          <span className="chain-step__field-label">
                            {t("chains.effort")}
                          </span>
                          <select
                            className="chain-step__field-input"
                            value={step.effort ?? ""}
                            onChange={(e) =>
                              updateStep(idx, {
                                effort:
                                  (e.target.value as EffortLevel) || undefined,
                              })
                            }
                          >
                            <option value="">{t("chains.effortDefault")}</option>
                            {EFFORT_LEVELS.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="chain-step__prompt-wrap">
                        <textarea
                          ref={(el) => {
                            textareaRefs.current[idx] = el;
                          }}
                          className="chain-step__prompt"
                          value={step.prompt}
                          onChange={(e) =>
                            updateStep(idx, { prompt: e.target.value })
                          }
                          placeholder={t("chains.promptPlaceholder")}
                        />
                        <div className="chain-step__prompt-toolbar">
                          <div className="chain-step__ref-picker">
                            <button
                              type="button"
                              className="chain-step__ref-btn"
                              disabled={priorIds.length === 0}
                              onClick={() =>
                                setRefMenuOpenFor(
                                  refMenuOpenFor === idx ? null : idx,
                                )
                              }
                              aria-haspopup="menu"
                              aria-expanded={refMenuOpenFor === idx}
                            >
                              + {t("chains.insertRef")}
                            </button>
                            {refMenuOpenFor === idx && priorIds.length > 0 && (
                              <div className="chain-step__ref-menu" role="menu">
                                {priorIds.map((rid, i) => (
                                  <button
                                    key={rid}
                                    type="button"
                                    className="chain-step__ref-menu-item"
                                    role="menuitem"
                                    onClick={() => insertRefAtCaret(idx, rid)}
                                  >
                                    <span className="chain-step__ref-menu-n">
                                      {i + 1}
                                    </span>
                                    <span className="chain-step__ref-menu-id">
                                      {rid}
                                    </span>
                                    <span className="chain-step__ref-menu-title">
                                      {editSteps[i]?.title || ""}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          {refs.length > 0 && (
                            <div className="chain-step__ref-chips">
                              {refs.map((r) => {
                                const known = allIds.has(r);
                                const forward =
                                  known && stepIds.indexOf(r) >= idx;
                                return (
                                  <span
                                    key={r}
                                    className={`chain-step__ref-chip ${
                                      !known
                                        ? "is-unknown"
                                        : forward
                                          ? "is-forward"
                                          : ""
                                    }`}
                                    title={
                                      !known
                                        ? t("chains.refUnknown")
                                        : forward
                                          ? t("chains.refForward")
                                          : t("chains.refOk")
                                    }
                                  >
                                    {r}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button type="button" className="chain-add-btn" onClick={addStep}>
                + {t("chains.addStep")}
              </button>

              {serverIssues.length > 0 && (
                <div className="chain-editor__issues" role="alert">
                  <div className="chain-editor__issues-title">
                    {t("chains.issueBannerTitle", {
                      count: serverIssues.length,
                    })}
                  </div>
                  <ul className="chain-editor__issues-list">
                    {serverIssues.map((m, i) => (
                      <li key={i}>
                        {m.stepIndex !== undefined && (
                          <span className="chain-editor__issue-step">
                            #{m.stepIndex + 1}
                          </span>
                        )}
                        <code>{m.code}</code> — {m.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="chain-editor__hint">{t("chains.formatHint")}</div>
            </>
          )}
        </section>
      </div>

      <ChainImportDialog
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onCreated={handleImported}
      />
    </div>
  );
}
