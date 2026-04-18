/** A single directory entry returned by the fs-browse API. */
export interface FsBrowseEntry {
  /** Directory name (not full path). */
  name: string;
  /** Absolute path to the directory. */
  path: string;
  /** Whether this directory contains subdirectories (hint for lazy-loading UI). */
  hasChildren: boolean;
}

/** Response shape for GET /api/v1/fs/browse. */
export interface FsBrowseResponse {
  /** The absolute path that was listed. */
  currentPath: string;
  /** Subdirectory entries within currentPath. */
  entries: FsBrowseEntry[];
}
