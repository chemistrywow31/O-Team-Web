/**
 * Format a cost in USD. Returns null for zero/undefined cost (caller decides fallback).
 * @param costUsd - Cost in USD
 * @returns Formatted string like "$0.05" or null if zero/falsy
 */
export function formatCost(costUsd: number | undefined | null): string | null {
  if (!costUsd || costUsd <= 0) return null;
  if (costUsd < 0.01) return `$${costUsd.toFixed(4)}`;
  return `$${costUsd.toFixed(2)}`;
}

/**
 * Format duration in milliseconds to human-readable string.
 * @param ms - Duration in milliseconds
 * @returns Formatted string like "12s", "2m 30s", "1h 5m", or null if zero/falsy
 */
export function formatDurationMs(ms: number | undefined | null): string | null {
  if (!ms || ms <= 0) return null;
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds === 0) return "<1s";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
