import { useTranslation } from "react-i18next";

/** Props for the BinaryRenderer component. */
export interface BinaryRendererProps {
  /** Original file name for download */
  fileName: string;
  /** File size in bytes */
  size: number;
  /** Base64-encoded file content */
  content: string;
  /** Detected MIME type */
  mimeType: string;
}

/**
 * Format a byte count into a human-readable string.
 *
 * @param bytes - Number of bytes
 * @returns Human-readable string (e.g., "1.5 KB", "10.0 MB")
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Convert a base64 string to a Blob with the given MIME type.
 *
 * @param base64 - Base64-encoded content
 * @param mimeType - MIME type for the Blob
 * @returns Blob instance
 */
function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  return new Blob([byteNumbers], { type: mimeType });
}

/**
 * BinaryRenderer displays a download button for binary files that cannot
 * be rendered inline. Shows the filename, human-readable size, and a
 * prominent download button.
 */
export function BinaryRenderer({
  fileName,
  size,
  content,
  mimeType,
}: BinaryRendererProps): JSX.Element {
  const { t } = useTranslation();

  const handleDownload = (): void => {
    const blob = base64ToBlob(content, mimeType);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="binary-renderer">
      <div className="binary-renderer__icon">&#128462;</div>
      <div className="binary-renderer__name">{fileName}</div>
      <div className="binary-renderer__size">{formatBytes(size)}</div>
      <button
        className="binary-renderer__download"
        onClick={handleDownload}
        type="button"
        aria-label={`Download ${fileName}`}
      >
        {t("common.download")}
      </button>
    </div>
  );
}
