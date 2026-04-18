import { useState } from "react";
import { useTranslation } from "react-i18next";
import "./KeyValueEditor.css";

/** Props for the KeyValueEditor component. */
export interface KeyValueEditorProps {
  entries: Record<string, string>;
  onChange: (entries: Record<string, string>) => void;
}

/** Internal representation of a key-value row with stable ID. */
interface KVRow {
  id: number;
  key: string;
  value: string;
}

/**
 * KeyValueEditor renders an editable list of key-value pairs.
 * Used for environment variable overrides in node configuration.
 */
export function KeyValueEditor({ entries, onChange }: KeyValueEditorProps): JSX.Element {
  const { t } = useTranslation();
  const [nextId, setNextId] = useState(0);
  const [rows, setRows] = useState<KVRow[]>(() =>
    Object.entries(entries ?? {}).map(([key, value], i) => ({ id: i, key, value }))
  );

  const syncToParent = (updatedRows: KVRow[]): void => {
    const result: Record<string, string> = {};
    for (const row of updatedRows) {
      if (row.key.trim()) {
        result[row.key.trim()] = row.value;
      }
    }
    onChange(result);
  };

  const handleKeyChange = (id: number, newKey: string): void => {
    const updated = rows.map((r) => (r.id === id ? { ...r, key: newKey } : r));
    setRows(updated);
    syncToParent(updated);
  };

  const handleValueChange = (id: number, newValue: string): void => {
    const updated = rows.map((r) => (r.id === id ? { ...r, value: newValue } : r));
    setRows(updated);
    syncToParent(updated);
  };

  const handleDelete = (id: number): void => {
    const updated = rows.filter((r) => r.id !== id);
    setRows(updated);
    syncToParent(updated);
  };

  const handleAdd = (): void => {
    const newId = nextId > 0 ? nextId : rows.length;
    setRows([...rows, { id: newId, key: "", value: "" }]);
    setNextId(newId + 1);
  };

  return (
    <div className="kv-editor">
      {rows.map((row) => (
        <div key={row.id} className="kv-editor__row">
          <input
            type="text"
            className="kv-editor__key"
            value={row.key}
            onChange={(e) => handleKeyChange(row.id, e.target.value)}
            placeholder={t("canvas.envKeyPlaceholder")}
            aria-label={t("canvas.envKeyPlaceholder")}
          />
          <input
            type="text"
            className="kv-editor__value"
            value={row.value}
            onChange={(e) => handleValueChange(row.id, e.target.value)}
            placeholder={t("canvas.envValuePlaceholder")}
            aria-label={t("canvas.envValuePlaceholder")}
          />
          <button
            type="button"
            className="kv-editor__delete"
            onClick={() => handleDelete(row.id)}
            aria-label={t("common.delete")}
          >
            &times;
          </button>
        </div>
      ))}
      <button
        type="button"
        className="kv-editor__add"
        onClick={handleAdd}
      >
        {t("canvas.addVariable")}
      </button>
    </div>
  );
}
