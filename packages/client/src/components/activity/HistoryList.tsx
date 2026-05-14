import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Run, RunState } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { RunStatusIcon } from "../runs/RunStatusIcon";
import { formatDuration } from "../../utils/duration";
import "./HistoryList.css";

const PAGE_SIZE = 20;

const FILTER_CHIPS: Array<{ id: string; state: RunState | null; labelKey: string }> = [
  { id: "all", state: null, labelKey: "activity.filterAll" },
  { id: "complete", state: "COMPLETE", labelKey: "activity.filterComplete" },
  { id: "failed", state: "ERROR", labelKey: "activity.filterFailed" },
  { id: "cancelled", state: "CANCELLED", labelKey: "activity.filterCancelled" },
];

interface HistoryListProps {
  onOpen: (runId: string) => void;
}

/** HistoryList — paginated run history grouped by day, filterable by state. */
export function HistoryList({ onOpen }: HistoryListProps): JSX.Element {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const stateParam = searchParams.get("state");
  const pageParam = Number(searchParams.get("page") ?? "1");
  const currentPage = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  const historyRuns = useRunStore((s) => s.historyRuns);
  const historyTotal = useRunStore((s) => s.historyTotal);
  const historyLoading = useRunStore((s) => s.historyLoading);

  useEffect(() => {
    const params: { state?: RunState; limit: number; offset: number } = {
      limit: PAGE_SIZE,
      offset: (currentPage - 1) * PAGE_SIZE,
    };
    if (stateParam) params.state = stateParam as RunState;
    void useRunStore.getState().fetchHistoryRuns(params);
  }, [stateParam, currentPage]);

  const updateParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams);
      for (const [k, v] of Object.entries(updates)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams],
  );

  const handleFilter = useCallback(
    (state: RunState | null) => {
      updateParam({ state: state ?? null, page: "1" });
    },
    [updateParam],
  );

  const grouped = useMemo(() => groupByDay(historyRuns), [historyRuns]);

  const totalPages = Math.max(1, Math.ceil(historyTotal / PAGE_SIZE));

  const activeChip = FILTER_CHIPS.find((c) => c.state === (stateParam as RunState | null)) ?? FILTER_CHIPS[0];

  return (
    <div className="history-list" data-testid="history-list">
      <div className="history-list__filters" role="tablist">
        {FILTER_CHIPS.map((chip) => (
          <button
            key={chip.id}
            role="tab"
            aria-selected={activeChip.id === chip.id}
            className={`history-chip${activeChip.id === chip.id ? " history-chip--active" : ""}`}
            onClick={() => handleFilter(chip.state)}
            type="button"
            data-testid={`history-chip-${chip.id}`}
          >
            {t(chip.labelKey)}
          </button>
        ))}
      </div>

      {historyLoading && historyRuns.length === 0 ? (
        <div className="history-list__loading">
          {[1, 2, 3].map((i) => (
            <div key={i} className="history-list__skeleton" />
          ))}
        </div>
      ) : historyRuns.length === 0 ? (
        <div className="activity-empty" data-testid="history-empty">
          <div className="activity-empty__icon" aria-hidden="true">∅</div>
          <p className="activity-empty__title">{t("activity.historyEmptyTitle")}</p>
          <p className="activity-empty__sub">{t("activity.historyEmptySub")}</p>
        </div>
      ) : (
        <div className="history-list__groups">
          {grouped.map((group) => (
            <section key={group.day} className="history-group">
              <header className="history-group__head">
                <span className="history-group__date">{group.day}</span>
                <span className="history-group__count">{group.runs.length} · {t("activity.runsWord")}</span>
              </header>
              <ul className="history-group__list">
                {group.runs.map((run) => (
                  <HistoryRow key={run.runId} run={run} onOpen={onOpen} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {historyTotal > PAGE_SIZE && (
        <div className="history-list__pager">
          <button
            type="button"
            className="history-list__page-btn"
            onClick={() => updateParam({ page: String(Math.max(1, currentPage - 1)) })}
            disabled={currentPage <= 1}
          >
            {t("runs.prev")}
          </button>
          <span className="history-list__page-info">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            className="history-list__page-btn"
            onClick={() => updateParam({ page: String(Math.min(totalPages, currentPage + 1)) })}
            disabled={currentPage >= totalPages}
          >
            {t("runs.next")}
          </button>
        </div>
      )}
    </div>
  );
}

function HistoryRow({
  run,
  onOpen,
}: {
  run: Run;
  onOpen: (id: string) => void;
}): JSX.Element {
  const { t } = useTranslation();
  return (
    <li className="history-row">
      <button
        type="button"
        className="history-row__btn"
        onClick={() => onOpen(run.runId)}
        data-testid={`history-run-${run.runId}`}
      >
        <RunStatusIcon state={run.state} size="sm" />
        <span className="history-row__name">{run.workflowSnapshot.name}</span>
        <span className="history-row__time">
          {run.finishedAt
            ? new Date(run.finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "—"}
        </span>
        <span className="history-row__duration">
          {formatDuration(run.startedAt, run.finishedAt)}
        </span>
      </button>
    </li>
  );
}

export interface DayGroup {
  day: string;
  runs: Run[];
}

/** Group runs by YYYY-MM-DD derived from finishedAt or startedAt. Exported for tests. */
export function groupByDay(runs: Run[]): DayGroup[] {
  const map = new Map<string, Run[]>();
  for (const run of runs) {
    const anchor = run.finishedAt ?? run.startedAt ?? run.createdAt;
    const key = anchor ? new Date(anchor).toISOString().slice(0, 10) : "—";
    const list = map.get(key) ?? [];
    list.push(run);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, runs]) => ({ day, runs }));
}
