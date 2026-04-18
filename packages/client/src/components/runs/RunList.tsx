import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Run } from "@o-team/shared";
import { groupRunsByDate } from "../../utils/date-group";
import { RunListItem } from "./RunListItem";
import { RunListFilter } from "./RunListFilter";
import { RunListPagination } from "./RunListPagination";
import { Skeleton } from "../ui/Skeleton";
import styles from "./RunList.module.css";

export interface RunListProps {
  runs: Run[];
  total: number;
  isLoading: boolean;
  selectedRunId: string | null;
  stateFilter: string;
  currentPage: number;
  pageSize: number;
  onSelectRun: (runId: string) => void;
  onFilterChange: (state: string) => void;
  onPageChange: (page: number) => void;
}

/** Main run list component with date grouping, filter, and pagination. */
export function RunList({
  runs,
  total,
  isLoading,
  selectedRunId,
  stateFilter,
  currentPage,
  pageSize,
  onSelectRun,
  onFilterChange,
  onPageChange,
}: RunListProps): JSX.Element {
  const { t } = useTranslation();
  const groups = useMemo(() => groupRunsByDate(runs), [runs]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>{t("runs.title")}</h2>
        <RunListFilter value={stateFilter} onChange={onFilterChange} />
      </div>

      <div className={styles.list}>
        {isLoading && (
          <div className={styles.loading}>
            <Skeleton variant="text" count={5} />
          </div>
        )}

        {!isLoading && runs.length === 0 && (
          <div className={styles.empty}>{t("runs.noRunsYet")}</div>
        )}

        {!isLoading &&
          groups.map((group) => (
            <div key={group.date} className={styles.dateGroup}>
              <div className={styles.dateLabel}>{group.date}</div>
              {group.runs.map((run) => (
                <RunListItem
                  key={run._id}
                  run={run}
                  isSelected={run.runId === selectedRunId}
                  onClick={() => onSelectRun(run.runId)}
                />
              ))}
            </div>
          ))}
      </div>

      {!isLoading && total > 0 && (
        <div className={styles.footer}>
          <RunListPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  );
}
