/**
 * Format the duration between two timestamps into a human-readable string.
 *
 * @param startedAt - Start timestamp (Date, ISO string, or null)
 * @param finishedAt - End timestamp (Date, ISO string, or null for "still running")
 * @returns Formatted duration string (e.g., "5m 30s", "1h 2m", "45s", "-")
 */
export function formatDuration(
  startedAt: Date | string | null,
  finishedAt: Date | string | null,
): string {
  if (!startedAt) return "-";
  const start = new Date(startedAt).getTime();
  const end = finishedAt ? new Date(finishedAt).getTime() : Date.now();
  const totalSeconds = Math.max(0, Math.floor((end - start) / 1000));
  if (totalSeconds === 0) return "0s";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
