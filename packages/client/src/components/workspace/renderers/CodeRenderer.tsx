import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";

/** Map of file extensions to Prism language identifiers. */
const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  py: "python",
  go: "go",
  rs: "rust",
  sh: "bash",
  yaml: "yaml",
  yml: "yaml",
  json: "json",
  xml: "xml",
  toml: "toml",
  css: "css",
  html: "html",
  htm: "html",
  sql: "sql",
  md: "markdown",
  rb: "ruby",
  java: "java",
  c: "c",
  cpp: "cpp",
  h: "c",
  hpp: "cpp",
};

/** Props for the CodeRenderer component. */
export interface CodeRendererProps {
  /** Source code content */
  content: string;
  /** Prism language identifier (e.g., "typescript", "python") */
  language: string;
}

/**
 * Resolve a file extension to a Prism language identifier.
 *
 * @param ext - File extension without dot (e.g., "ts", "py")
 * @returns Prism language identifier, defaulting to "text" for unknown extensions
 */
export function extensionToLanguage(ext: string): string {
  return EXTENSION_TO_LANGUAGE[ext.toLowerCase()] || "text";
}

/**
 * CodeRenderer renders source code with Prism syntax highlighting using the
 * vscDarkPlus dark theme. Language is detected from the file extension.
 */
export function CodeRenderer({ content, language }: CodeRendererProps): JSX.Element {
  return (
    <div className="code-renderer">
      <SyntaxHighlighter
        style={vscDarkPlus}
        language={language}
        customStyle={{
          background: "transparent",
          margin: 0,
          padding: "16px",
          fontSize: "13px",
          lineHeight: "1.5",
        }}
        showLineNumbers
      >
        {content}
      </SyntaxHighlighter>
    </div>
  );
}
