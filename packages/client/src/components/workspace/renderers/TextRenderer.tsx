/** Props for the TextRenderer component. */
export interface TextRendererProps {
  /** Plain text content to render */
  content: string;
}

/**
 * TextRenderer renders plain text and log files in a pre element
 * with JetBrains Mono monospace font and word-wrap support.
 */
export function TextRenderer({ content }: TextRendererProps): JSX.Element {
  return <pre className="text-renderer">{content}</pre>;
}
