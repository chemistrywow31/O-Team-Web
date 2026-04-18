/** Props for the ImageRenderer component. */
export interface ImageRendererProps {
  /** Base64-encoded image content */
  content: string;
  /** MIME type (e.g., "image/png", "image/svg+xml") */
  mimeType: string;
  /** File name for alt text */
  fileName: string;
}

/**
 * ImageRenderer displays images inline via an img tag with responsive sizing.
 * SVG files are also rendered via img tag (not inline SVG) to prevent script execution.
 */
export function ImageRenderer({
  content,
  mimeType,
  fileName,
}: ImageRendererProps): JSX.Element {
  const dataUrl = `data:${mimeType};base64,${content}`;

  return (
    <div className="image-renderer">
      <img
        src={dataUrl}
        alt={fileName}
        className="image-renderer__img"
      />
    </div>
  );
}
