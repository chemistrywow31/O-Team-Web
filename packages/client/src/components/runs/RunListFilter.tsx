import { useTranslation } from "react-i18next";
import styles from "./RunListFilter.module.css";

export interface RunListFilterProps {
  value: string;
  onChange: (state: string) => void;
}

/** State values for filter options (technical identifiers stay as-is). */
const STATE_OPTIONS = [
  { value: "COMPLETE" },
  { value: "ERROR" },
  { value: "CANCELLED" },
  { value: "RUNNING" },
  { value: "PAUSED" },
];

/** State filter dropdown for the run list. */
export function RunListFilter({ value, onChange }: RunListFilterProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <select
      className={styles.select}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Filter runs by state"
    >
      <option value="">{t("runs.filterAll")}</option>
      {STATE_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.value}
        </option>
      ))}
    </select>
  );
}
