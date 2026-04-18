/**
 * Represents a node in the workspace file tree.
 * Used by the workspace API to return recursive directory structures.
 */
export interface FileNode {
  /** File or directory name */
  name: string;
  /** Relative path from workspace root */
  path: string;
  /** Whether this entry is a file or directory */
  type: "file" | "directory";
  /** File size in bytes (files only) */
  size?: number;
  /** Last modified time as ISO 8601 string (files only) */
  mtime?: string;
  /** Child entries (directories only) */
  children?: FileNode[];
}

/**
 * Response shape for the workspace file content endpoint.
 * Contains the file content with metadata about encoding and truncation.
 */
export interface WorkspaceFileResponse {
  /** Relative path from workspace root */
  path: string;
  /** Detected MIME type */
  mimeType: string;
  /** Content encoding: utf8 for text, base64 for binary */
  encoding: "utf8" | "base64";
  /** File content (text or base64-encoded) */
  content: string;
  /** File size in bytes */
  size: number;
  /** Whether the content was truncated (only present if true) */
  truncated?: boolean;
  /** Original file size before truncation (only present if truncated) */
  originalSize?: number;
}
