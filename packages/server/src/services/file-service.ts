import path from "path";
import { readdir, stat, readFile, open } from "fs/promises";
import type { FileNode } from "@o-team/shared";
import { ServiceError } from "./team-service.js";

/**
 * Service for workspace file operations: directory scanning, file reading,
 * path safety, MIME type detection, encoding selection, and truncation.
 *
 * All methods are static since no instance state is needed.
 */
export class FileService {
  /** Directories excluded from workspace scanning */
  static readonly EXCLUDED_DIRS = new Set([
    "node_modules",
    ".git",
    "__pycache__",
    ".DS_Store",
  ]);

  /** Extension-to-MIME-type mapping for common file types */
  static readonly EXTENSION_MIME_MAP: Record<string, string> = {
    md: "text/markdown",
    html: "text/html",
    htm: "text/html",
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    ts: "text/typescript",
    tsx: "text/typescript",
    js: "text/javascript",
    jsx: "text/javascript",
    py: "text/x-python",
    go: "text/x-go",
    rs: "text/x-rust",
    sh: "text/x-sh",
    yaml: "text/yaml",
    yml: "text/yaml",
    json: "application/json",
    xml: "application/xml",
    toml: "text/x-toml",
    txt: "text/plain",
    log: "text/plain",
    env: "text/plain",
    csv: "text/csv",
    css: "text/css",
  };

  /** MIME type prefixes and exact matches that indicate text content */
  static readonly TEXT_MIME_PREFIXES = [
    "text/",
    "application/json",
    "application/xml",
    "application/javascript",
  ];

  /** Maximum file size before truncation (5MB) */
  static readonly MAX_FILE_SIZE = 5_242_880;

  /** Truncated content size (50KB) */
  static readonly TRUNCATE_SIZE = 51_200;

  /**
   * Resolve a relative path within a workspace root and verify it does not escape.
   *
   * @param relativePath - The relative path to resolve
   * @param workspaceRoot - The absolute workspace root directory
   * @returns The resolved absolute path
   * @throws ServiceError PATH_TRAVERSAL_DETECTED (400) if the path escapes the workspace
   */
  static safeWorkspacePath(relativePath: string, workspaceRoot: string): string {
    const resolved = path.resolve(workspaceRoot, relativePath);
    // Must equal workspaceRoot or be inside it (workspaceRoot + separator prefix)
    if (resolved !== workspaceRoot && !resolved.startsWith(workspaceRoot + path.sep)) {
      throw new ServiceError(
        "PATH_TRAVERSAL_DETECTED",
        `Path traversal detected: ${relativePath}`,
        400,
      );
    }
    return resolved;
  }

  /**
   * Detect the MIME type of a file based on its extension.
   * Falls back to content sniffing for unknown extensions.
   *
   * @param filePath - Absolute path to the file
   * @param _workspaceRoot - Workspace root (unused, kept for API consistency)
   * @returns The detected MIME type string
   */
  static async detectMimeType(filePath: string, _workspaceRoot: string): Promise<string> {
    const ext = path.extname(filePath).slice(1).toLowerCase();

    // Try extension lookup first
    if (ext && FileService.EXTENSION_MIME_MAP[ext]) {
      return FileService.EXTENSION_MIME_MAP[ext];
    }

    // Content sniffing for unknown extensions
    try {
      const fd = await open(filePath, "r");
      try {
        const buffer = Buffer.alloc(512);
        const { bytesRead } = await fd.read(buffer, 0, 512, 0);
        const sample = buffer.subarray(0, bytesRead);

        // Try decoding as UTF-8 and check for replacement characters
        const decoded = sample.toString("utf8");
        const hasReplacementChar = decoded.includes("\uFFFD");
        // Check for null bytes and other common binary indicators
        const hasNullByte = sample.includes(0x00);

        if (hasReplacementChar || hasNullByte) {
          return "application/octet-stream";
        }
        return "text/plain";
      } finally {
        await fd.close();
      }
    } catch {
      return "application/octet-stream";
    }
  }

  /**
   * Determine the content encoding for a given MIME type.
   *
   * @param mimeType - The MIME type string
   * @returns "utf8" for text types, "base64" for binary types
   */
  static getEncoding(mimeType: string): "utf8" | "base64" {
    for (const prefix of FileService.TEXT_MIME_PREFIXES) {
      if (mimeType.startsWith(prefix) || mimeType === prefix) {
        return "utf8";
      }
    }
    return "base64";
  }

  /**
   * Read a workspace file with optional truncation for large files.
   *
   * @param absolutePath - Absolute path to the file
   * @param mimeType - The detected MIME type
   * @param encoding - The content encoding ("utf8" or "base64")
   * @returns Object with content, size, and optional truncation metadata
   */
  static async readWorkspaceFile(
    absolutePath: string,
    mimeType: string,
    encoding: "utf8" | "base64",
  ): Promise<{ content: string; size: number; truncated?: boolean; originalSize?: number }> {
    const fileStat = await stat(absolutePath);
    const fileSize = fileStat.size;

    if (fileSize > FileService.MAX_FILE_SIZE) {
      // Read only first TRUNCATE_SIZE bytes
      const fd = await open(absolutePath, "r");
      try {
        const buffer = Buffer.alloc(FileService.TRUNCATE_SIZE);
        await fd.read(buffer, 0, FileService.TRUNCATE_SIZE, 0);

        const content =
          encoding === "base64"
            ? buffer.toString("base64")
            : buffer.toString("utf8");

        return {
          content,
          size: FileService.TRUNCATE_SIZE,
          truncated: true,
          originalSize: fileSize,
        };
      } finally {
        await fd.close();
      }
    }

    // Read full file
    if (encoding === "base64") {
      const buffer = await readFile(absolutePath);
      return {
        content: buffer.toString("base64"),
        size: fileSize,
      };
    }

    const content = await readFile(absolutePath, "utf8");
    return {
      content,
      size: fileSize,
    };
  }

  /**
   * Recursively scan a directory and return a tree of FileNode objects.
   *
   * @param dirPath - Absolute path to the directory to scan
   * @param basePath - Absolute workspace root path (for computing relative paths)
   * @param depth - Current recursion depth (default 0)
   * @param maxDepth - Maximum recursion depth (default 10)
   * @returns Array of FileNode objects representing the directory tree
   */
  static async scanDirectory(
    dirPath: string,
    basePath: string,
    depth: number = 0,
    maxDepth: number = 10,
  ): Promise<FileNode[]> {
    const entries = await readdir(dirPath, { withFileTypes: true });
    const dirs: FileNode[] = [];
    const files: FileNode[] = [];

    for (const entry of entries) {
      const entryName = entry.name;

      // Skip excluded entries
      if (FileService.EXCLUDED_DIRS.has(entryName)) {
        continue;
      }

      const fullPath = path.join(dirPath, entryName);
      const relativePath = path.relative(basePath, fullPath);

      if (entry.isDirectory()) {
        const node: FileNode = {
          name: entryName,
          path: relativePath,
          type: "directory",
        };

        if (depth + 1 < maxDepth) {
          node.children = await FileService.scanDirectory(fullPath, basePath, depth + 1, maxDepth);
        }

        dirs.push(node);
      } else if (entry.isFile()) {
        const fileStat = await stat(fullPath);
        files.push({
          name: entryName,
          path: relativePath,
          type: "file",
          size: fileStat.size,
          mtime: fileStat.mtime.toISOString(),
        });
      }
    }

    // Sort directories first alphabetically, then files alphabetically
    dirs.sort((a, b) => a.name.localeCompare(b.name));
    files.sort((a, b) => a.name.localeCompare(b.name));

    return [...dirs, ...files];
  }
}
