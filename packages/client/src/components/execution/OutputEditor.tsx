import { useState } from "react";
import { useTranslation } from "react-i18next";
import "./OutputEditor.css";

export interface OutputEditorProps {
  content: string | null;
  loading: boolean;
  onSave: (content: string) => Promise<void>;
  onSaveAndApprove: (content: string) => Promise<void>;
  onClose: () => void;
}

/**
 * OutputEditor renders an inline editor for a node's output.md content.
 *
 * - Textarea pre-populated with current output.md content
 * - Save button writes output.md via PUT API
 * - Save & Approve writes and then approves the node
 * - Close button dismisses the editor
 */
export function OutputEditor({
  content,
  loading,
  onSave,
  onSaveAndApprove,
  onClose,
}: OutputEditorProps): JSX.Element {
  const { t } = useTranslation();
  const [value, setValue] = useState(content ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (): Promise<void> => {
    setSaving(true);
    try {
      await onSave(value);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndApprove = async (): Promise<void> => {
    setSaving(true);
    try {
      await onSaveAndApprove(value);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="output-editor" data-testid="output-editor">
      <div className="output-editor__header">
        <h3 className="output-editor__title">{t("execution.outputEditorTitle")}</h3>
        <button
          className="output-editor__close"
          onClick={onClose}
          type="button"
          aria-label={t("common.close")}
        >
          {"\u2715"}
        </button>
      </div>
      <div className="output-editor__body">
        {loading ? (
          <div className="output-editor__loading">{t("common.loading")}</div>
        ) : (
          <textarea
            className="output-editor__textarea"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            data-testid="output-editor-textarea"
            rows={12}
            placeholder={t("execution.outputNotAvailable")}
          />
        )}
      </div>
      <div className="output-editor__footer">
        <button
          className="output-editor__btn output-editor__btn--save"
          onClick={handleSave}
          disabled={saving || loading}
          type="button"
        >
          {saving ? t("execution.saving") : t("execution.saveOutput")}
        </button>
        <button
          className="output-editor__btn output-editor__btn--approve"
          onClick={handleSaveAndApprove}
          disabled={saving || loading}
          type="button"
        >
          {saving ? t("execution.saving") : t("execution.saveAndApprove")}
        </button>
      </div>
    </div>
  );
}
