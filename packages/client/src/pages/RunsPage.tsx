import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useRunStore } from "../stores/runStore";
import { RunList } from "../components/runs/RunList";
import { RunDetailPanel } from "../components/runs/RunDetailPanel";
import type { RunState } from "@o-team/shared";
import styles from "./RunsPage.module.css";

const PAGE_SIZE = 20;

/** Full RunsPage with dual-column layout: RunList + optional RunDetailPanel. */
export function RunsPage(): JSX.Element {
  const { runId } = useParams<{ runId?: string }>();
  const navigate = useNavigate();

  const historyRuns = useRunStore((s) => s.historyRuns);
  const historyTotal = useRunStore((s) => s.historyTotal);
  const historyLoading = useRunStore((s) => s.historyLoading);

  const [stateFilter, setStateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const params: { state?: RunState; limit: number; offset: number } = {
      limit: PAGE_SIZE,
      offset: (currentPage - 1) * PAGE_SIZE,
    };
    if (stateFilter) {
      params.state = stateFilter as RunState;
    }
    void useRunStore.getState().fetchHistoryRuns(params);
  }, [stateFilter, currentPage]);

  const handleFilterChange = useCallback((state: string): void => {
    setStateFilter(state);
    setCurrentPage(1);
  }, []);

  const handleSelectRun = useCallback(
    (selectedRunId: string): void => {
      navigate(`/runs/${selectedRunId}`);
    },
    [navigate],
  );

  const handlePageChange = useCallback((page: number): void => {
    setCurrentPage(page);
  }, []);

  const hasDetail = Boolean(runId);

  return (
    <div className={styles.page}>
      <div className={hasDetail ? styles.listColumn : styles.fullWidth}>
        <RunList
          runs={historyRuns}
          total={historyTotal}
          isLoading={historyLoading}
          selectedRunId={runId ?? null}
          stateFilter={stateFilter}
          currentPage={currentPage}
          pageSize={PAGE_SIZE}
          onSelectRun={handleSelectRun}
          onFilterChange={handleFilterChange}
          onPageChange={handlePageChange}
        />
      </div>
      {hasDetail && runId && (
        <div className={styles.detailColumn}>
          <RunDetailPanel runId={runId} />
        </div>
      )}
    </div>
  );
}
