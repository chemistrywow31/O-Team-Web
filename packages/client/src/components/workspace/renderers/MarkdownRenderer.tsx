import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import type { ComponentPropsWithoutRef } from "react";

/** Props for the MarkdownRenderer component. */
export interface MarkdownRendererProps {
  /** Raw markdown content string */
  content: string;
}

/**
 * Custom code block component for ReactMarkdown.
 * Detects language from className (language-xxx) and renders via SyntaxHighlighter
 * for fenced code blocks, or inline <code> for inline code.
 */
function CodeBlock({
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<"code">): JSX.Element {
  const match = /language-(\w+)/.exec(className || "");
  const code = String(children).replace(/\n$/, "");

  if (match) {
    return (
      <SyntaxHighlighter
        style={vscDarkPlus}
        language={match[1]}
        customStyle={{ background: "transparent", margin: 0, padding: "16px" }}
      >
        {code}
      </SyntaxHighlighter>
    );
  }

  return (
    <code className={className} {...rest}>
      {children}
    </code>
  );
}

/**
 * MarkdownRenderer renders markdown content with GFM support (tables, strikethrough,
 * task lists) and syntax-highlighted code blocks using Prism dark theme.
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps): JSX.Element {
  return (
    <div className="markdown-renderer">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ code: CodeBlock }}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
