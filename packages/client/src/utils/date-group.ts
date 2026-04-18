import type { Run } from "@o-team/shared";

/** A group of runs sharing the same local calendar date. */
export interface RunDateGroup {
  /** Date key in YYYY-MM-DD format (local timezone). */
  date: string;
  /** Runs within this date group, preserving the order from the input array. */
  runs: Run[];
}

/**
 * Group runs by their local calendar date (from createdAt).
 * Returns groups sorted newest date first. Within each group,
 * runs preserve the order from the input array (expected to be
 * already sorted by createdAt desc from the API).
 *
 * @param runs - Array of Run objects (typically sorted by createdAt desc)
 * @returns Array of RunDateGroup objects, newest date first
 */
export function groupRunsByDate(runs: Run[]): RunDateGroup[] {
  const groups = new Map<string, Run[]>();
  for (const run of runs) {
    const d = new Date(run.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const arr = groups.get(key);
    if (arr) {
      arr.push(run);
    } else {
      groups.set(key, [run]);
    }
  }
  // Convert to array sorted by date descending (runs already sorted by API)
  return Array.from(groups.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, dateRuns]) => ({ date, runs: dateRuns }));
}
