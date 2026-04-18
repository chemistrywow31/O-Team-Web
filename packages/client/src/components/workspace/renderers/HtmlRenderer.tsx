/** Props for the HtmlRenderer component. */
export interface HtmlRendererProps {
  /** Raw HTML content to render in sandboxed iframe */
  content: string;
}

/**
 * HtmlRenderer renders HTML files in a sandboxed iframe.
 * Allows scripts (needed for reveal.js, charts, etc.) but blocks
 * form submission, top-navigation, and same-origin access.
 */
export function HtmlRenderer({ content }: HtmlRendererProps): JSX.Element {
  return (
    <div className="html-renderer">
      <iframe
        sandbox="allow-scripts"
        srcDoc={content}
        title="HTML Preview"
        className="html-renderer__iframe"
      />
    </div>
  );
}
