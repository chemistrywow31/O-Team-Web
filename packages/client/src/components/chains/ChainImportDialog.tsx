import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  ChainImportResult,
  ChainValidationMessage,
  PromptChainDetail,
} from "@o-team/shared";
import { importChainYaml } from "../../lib/chains-api";
import { ApiError } from "../../lib/api-client";
import "./ChainImportDialog.css";

export interface ChainImportDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (chain: PromptChainDetail) => void;
}

const EXAMPLE_YAML = `# Paste a pipeline YAML (prompt nodes only)
version: "1"
name: Quick Analysis

nodes:
  - id: 01-research
    mode: auto
    prompt: |
      You are a researcher. Summarize the topic in 5 bullet points.

  - id: 02-analyze
    mode: auto
    prompt: |
      Analyze {{node:01-research}} and list pros/cons.
    model: claude-opus-4-7
    effort: high

  - id: 03-recommend
    mode: gate
    prompt: |
      Based on {{node:02-analyze}}, produce a final recommendation.
`;

export function ChainImportDialog({
  open,
  onClose,
  onCreated,
}: ChainImportDialogProps): JSX.Element | null {
  const { t } = useTranslation();
  const [yamlText, setYamlText] = useState("");
  const [name, setName] = useState("");
  const [result, setResult] = useState<ChainImportResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const debounceRef = useRef<number | null>(null);
  const yamlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  // Reset on open + manage focus (store prior focus, focus the textarea)
  useEffect(() => {
    if (open) {
      setYamlText("");
      setName("");
      setResult(null);
      setServerError(null);
      setIsValidating(false);
      setIsSubmitting(false);
      previouslyFocusedRef.current =
        (document.activeElement as HTMLElement) ?? null;
      // Defer until dialog mounted
      requestAnimationFrame(() => {
        yamlTextareaRef.current?.focus();
      });
    } else {
      previouslyFocusedRef.current?.focus?.();
      previouslyFocusedRef.current = null;
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // Debounced validation as user types
  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (!yamlText.trim()) {
      setResult(null);
      setServerError(null);
      return;
    }
    debounceRef.current = window.setTimeout(() => {
      void runDryRun();
    }, 350);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yamlText, name, open]);

  const runDryRun = async () => {
    setIsValidating(true);
    setServerError(null);
    try {
      const r = (await importChainYaml(
        yamlText,
        name || undefined,
        true,
      )) as ChainImportResult;
      setResult(r);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setServerError(message);
    } finally {
      setIsValidating(false);
    }
  };

  const handleCreate = async () => {
    if (!result || !result.validation.ok) return;
    setIsSubmitting(true);
    setServerError(null);
    try {
      const response = (await importChainYaml(
        yamlText,
        name || undefined,
        false,
      )) as { chain: PromptChainDetail };
      onCreated(response.chain);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        // If server returned structured validation, mirror into result
        const details = err.details as
          | { validation?: ChainImportResult["validation"]; issues?: ChainValidationMessage[] }
          | undefined;
        if (details?.validation) {
          setResult((prev) =>
            prev ? { ...prev, validation: details.validation! } : prev,
          );
        }
      } else {
        const message = err instanceof Error ? err.message : String(err);
        setServerError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExample = () => {
    setYamlText(EXAMPLE_YAML);
  };

  if (!open) return null;

  const hasContent = yamlText.trim().length > 0;
  const issues = result?.validation.issues ?? [];
  const warnings = result?.validation.warnings ?? [];
  const canCreate = !!result?.validation.ok && !isSubmitting && !isValidating;

  return (
    <div
      className="chain-import-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="chain-import-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chain-import-title"
      >
        <div className="chain-import-dialog__header">
          <h2 id="chain-import-title" className="chain-import-dialog__title">
            {t("chains.importTitle")}
          </h2>
          <button
            type="button"
            className="chain-import-dialog__close"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="chain-import-dialog__body">
          <label className="chain-import-dialog__field">
            <span className="chain-import-dialog__field-label">
              {t("chains.importNameOverride")}
            </span>
            <input
              className="chain-import-dialog__input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("chains.importNamePlaceholder")}
            />
          </label>

          <div className="chain-import-dialog__yaml-header">
            <span className="chain-import-dialog__field-label">
              {t("chains.importYamlLabel")}
            </span>
            <button
              type="button"
              className="chain-import-dialog__example-btn"
              onClick={handleExample}
            >
              {t("chains.importLoadExample")}
            </button>
          </div>
          <textarea
            ref={yamlTextareaRef}
            className="chain-import-dialog__yaml"
            value={yamlText}
            onChange={(e) => setYamlText(e.target.value)}
            placeholder={t("chains.importYamlPlaceholder")}
            spellCheck={false}
            aria-label={t("chains.importYamlLabel")}
          />

          {!hasContent && (
            <details className="chain-import-dialog__example" open>
              <summary className="chain-import-dialog__example-summary">
                {t("chains.importExampleTitle")}
                <button
                  type="button"
                  className="chain-import-dialog__example-fill"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleExample();
                  }}
                >
                  {t("chains.importExampleFill")}
                </button>
              </summary>
              <div className="chain-import-dialog__example-body">
                <p className="chain-import-dialog__example-note">
                  {t("chains.importExampleNote")}
                </p>
                <pre className="chain-import-dialog__example-code">
                  <code>{EXAMPLE_YAML}</code>
                </pre>
                <ul className="chain-import-dialog__example-legend">
                  <li>
                    <code>id</code> / <code>mode</code> —{" "}
                    {t("chains.importExampleLegendMode")}
                  </li>
                  <li>
                    <code>{"{{node:01-xxx}}"}</code> —{" "}
                    {t("chains.importExampleLegendRef")}
                  </li>
                  <li>
                    <code>model</code> / <code>effort</code> —{" "}
                    {t("chains.importExampleLegendModel")}
                  </li>
                </ul>
              </div>
            </details>
          )}

          <div className="chain-import-dialog__status" aria-live="polite">
            {!hasContent && (
              <div className="chain-import-dialog__status-hint">
                {t("chains.importEmptyHint")}
              </div>
            )}
            {hasContent && isValidating && (
              <div className="chain-import-dialog__status-checking">
                {t("chains.importChecking")}
              </div>
            )}
            {serverError && (
              <div className="chain-import-dialog__status-error">
                {serverError}
              </div>
            )}
            {result && !isValidating && (
              <ValidationReport issues={issues} warnings={warnings} />
            )}
            {result?.validation.ok && !isValidating && (
              <StepsPreview result={result} t={t} />
            )}
          </div>
        </div>

        <div className="chain-import-dialog__footer">
          <button
            type="button"
            className="chain-import-dialog__btn"
            onClick={onClose}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="chain-import-dialog__btn is-primary"
            disabled={!canCreate}
            onClick={() => void handleCreate()}
          >
            {isSubmitting
              ? t("common.loading")
              : t("chains.importCreateBtn", {
                  count: result?.steps.length ?? 0,
                })}
          </button>
        </div>
      </div>
    </div>
  );
}

function ValidationReport({
  issues,
  warnings,
}: {
  issues: ChainValidationMessage[];
  warnings: ChainValidationMessage[];
}): JSX.Element {
  const { t } = useTranslation();

  if (issues.length === 0 && warnings.length === 0) {
    return (
      <div className="chain-import-dialog__status-ok">
        {t("chains.importAllGood")}
      </div>
    );
  }

  return (
    <div className="chain-import-dialog__report">
      {issues.length > 0 && (
        <div className="chain-import-dialog__panel is-issue">
          <div className="chain-import-dialog__panel-title">
            {t("chains.importIssues", { count: issues.length })}
          </div>
          <ul className="chain-import-dialog__msgs">
            {issues.map((m, i) => (
              <li key={`i-${i}`}>
                <code>{m.code}</code> — {m.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="chain-import-dialog__panel is-warning">
          <div className="chain-import-dialog__panel-title">
            {t("chains.importWarnings", { count: warnings.length })}
          </div>
          <ul className="chain-import-dialog__msgs">
            {warnings.map((m, i) => (
              <li key={`w-${i}`}>
                <code>{m.code}</code> — {m.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StepsPreview({
  result,
  t,
}: {
  result: ChainImportResult;
  t: (k: string, opts?: Record<string, unknown>) => string;
}): JSX.Element {
  return (
    <div className="chain-import-dialog__preview">
      <div className="chain-import-dialog__panel-title">
        {t("chains.importPreviewTitle", {
          name: result.name,
          count: result.steps.length,
        })}
      </div>
      <ol className="chain-import-dialog__preview-list">
        {result.steps.map((s, i) => (
          <li key={i}>
            <span className="chain-import-dialog__preview-title">
              {s.title}
            </span>
            {s.model && (
              <span className="chain-import-dialog__preview-tag">
                model: {s.model}
              </span>
            )}
            {s.effort && (
              <span className="chain-import-dialog__preview-tag">
                effort: {s.effort}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
