import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { WorkflowNode } from "@o-team/shared";
import "./StepRefPicker.css";

export interface StepRefPickerProps {
  /** Nodes available for reference (ordered by execution position). */
  priorNodes: WorkflowNode[];
  onPick: (token: string) => void;
  onClose: () => void;
}

/**
 * Popover listing every prior node in the workflow with its `{{step:N}}` token.
 * Picking a row inserts the token into the prompt textarea at the caret.
 *
 * Execution order is determined by array position in the workflow's `nodes`
 * list, so step numbers are 1-based offsets into that array.
 */
export function StepRefPicker({ priorNodes, onPick, onClose }: StepRefPickerProps): JSX.Element {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent): void => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    // Defer to avoid catching the opening click itself
    const raf = requestAnimationFrame(() => {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  return (
    <div
      ref={rootRef}
      className="step-ref-picker"
      role="dialog"
      aria-label={t("canvas.insertStepRefTitle")}
      data-testid="step-ref-picker"
    >
      <div className="step-ref-picker__header">
        <span className="step-ref-picker__title">{t("canvas.insertStepRefTitle")}</span>
      </div>
      {priorNodes.length === 0 ? (
        <div className="step-ref-picker__empty">{t("canvas.insertStepRefEmpty")}</div>
      ) : (
        <>
          <div className="step-ref-picker__hint">{t("canvas.insertStepRefHint")}</div>
          <ul className="step-ref-picker__list">
            {priorNodes.map((node, idx) => {
              const stepIndex = idx + 1;
              const token = `{{step:${stepIndex}}}`;
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    className="step-ref-picker__row"
                    onClick={() => onPick(token)}
                    data-testid={`step-ref-pick-${stepIndex}`}
                  >
                    <span className="step-ref-picker__token">{token}</span>
                    <span className="step-ref-picker__node">
                      <span className="step-ref-picker__label">{node.label}</span>
                      <span className="step-ref-picker__slug">{node.teamSlug}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
