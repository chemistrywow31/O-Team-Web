import AdmZip from "adm-zip";

const DEFAULT_MAX_UNCOMPRESSED_MB = 500;
const DEFAULT_MAX_ENTRIES = 50000;
const SYMLINK_FLAG = 0o120000;

/**
 * Result of ZIP validation.
 * If valid, rootPrefix indicates the path prefix to strip when extracting.
 */
export interface ZipValidationResult {
  valid: boolean;
  error?: string;
  message?: string;
  /** "" if CLAUDE.md at root, "dirname/" if nested in single top-level dir */
  rootPrefix?: string;
}

/**
 * Options for ZIP validation limits.
 */
export interface ZipValidationOptions {
  /** Maximum total uncompressed size in MB (default: 500) */
  maxUncompressedMb?: number;
  /** Maximum number of entries (default: 5000) */
  maxEntries?: number;
}

/**
 * Validate a ZIP buffer for security and structural requirements.
 *
 * Checks performed (in order):
 * 1. Empty ZIP detection
 * 2. Entry count limit
 * 3. Uncompressed size limit (ZIP bomb detection)
 * 4. Path traversal detection (..)
 * 5. Symbolic link detection
 * 6. CLAUDE.md existence (at root or in single top-level directory)
 *
 * @param buffer - The ZIP file buffer to validate
 * @param options - Optional validation limits
 * @returns A ZipValidationResult with valid status and rootPrefix
 */
export function validateZip(
  buffer: Buffer,
  options?: ZipValidationOptions,
): ZipValidationResult {
  const maxUncompressedMb = options?.maxUncompressedMb ?? DEFAULT_MAX_UNCOMPRESSED_MB;
  const maxEntries = options?.maxEntries ?? DEFAULT_MAX_ENTRIES;

  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();

  // Check 1: Empty ZIP
  if (entries.length === 0) {
    return {
      valid: false,
      error: "INVALID_ZIP",
      message: "ZIP file is empty",
    };
  }

  // Check 2: Entry count limit
  if (entries.length > maxEntries) {
    return {
      valid: false,
      error: "INVALID_ZIP",
      message: `Too many entries (max ${maxEntries})`,
    };
  }

  // Check 3: Uncompressed size limit
  const maxBytes = maxUncompressedMb * 1024 * 1024;
  let totalUncompressed = 0;
  for (const entry of entries) {
    totalUncompressed += entry.header.size;
    if (totalUncompressed > maxBytes) {
      return {
        valid: false,
        error: "INVALID_ZIP",
        message: `Uncompressed size exceeds limit of ${maxUncompressedMb}MB`,
      };
    }
  }

  // Check 4: Path traversal
  for (const entry of entries) {
    if (entry.entryName.includes("..")) {
      return {
        valid: false,
        error: "INVALID_ZIP",
        message: "Path traversal detected",
      };
    }
  }

  // Check 5: Filter out symbolic links (skip them, don't reject the whole ZIP)
  const nonSymlinkEntries = entries.filter((entry) => {
    const unixAttrs = (entry.header.attr >>> 16) & 0xffff;
    return (unixAttrs & SYMLINK_FLAG) !== SYMLINK_FLAG;
  });

  // Check 6: CLAUDE.md existence and root prefix detection
  const entryNames = nonSymlinkEntries.map((e) => e.entryName);

  // Check for CLAUDE.md at root
  if (entryNames.includes("CLAUDE.md")) {
    return { valid: true, rootPrefix: "" };
  }

  // Check for single top-level directory containing CLAUDE.md
  const topLevelDirs = new Set<string>();
  for (const name of entryNames) {
    const firstSlash = name.indexOf("/");
    if (firstSlash > 0) {
      topLevelDirs.add(name.slice(0, firstSlash));
    }
  }

  if (topLevelDirs.size === 1) {
    const dirName = [...topLevelDirs][0];
    if (entryNames.includes(`${dirName}/CLAUDE.md`)) {
      return { valid: true, rootPrefix: `${dirName}/` };
    }
  }

  return {
    valid: false,
    error: "INVALID_ZIP",
    message: "CLAUDE.md not found",
  };
}
