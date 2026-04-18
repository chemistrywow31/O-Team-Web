import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { logger } from "../logger.js";

const MAX_LOG_CHARS = 5000;
const MAX_TREE_DEPTH = 3;
const CHAT_CONTEXT_PATTERN = /^\.chat-context-.*\.md$/;

/** Parameters for generating a chat context file. */
export interface ChatContextParams {
  nodeId: string;
  nodeLabel: string;
  teamSlug: string;
  cleanLogPath: string;
  workspacePath: string;
}

/**
 * Read the last N characters from a file. If the file is smaller than N,
 * the entire file content is returned.
 *
 * @param filePath - Path to the file
 * @param maxChars - Maximum characters to read from the end
 * @returns The tail of the file content
 */
async function readTailChars(filePath: string, maxChars: number): Promise<string> {
  const stat = await fsp.stat(filePath);
  const size = stat.size;

  if (size <= maxChars) {
    return fsp.readFile(filePath, "utf-8");
  }

  // Read only the last maxChars bytes (approximate for UTF-8 single-byte chars)
  const fd = await fsp.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(maxChars);
    const offset = size - maxChars;
    await fd.read(buffer, 0, maxChars, offset);
    return buffer.toString("utf-8");
  } finally {
    await fd.close();
  }
}

/**
 * Build a directory tree string limited to a given depth.
 * Filters out files matching the .chat-context-*.md pattern.
 *
 * @param dirPath - Root directory to scan
 * @param maxDepth - Maximum depth to recurse
 * @param currentDepth - Current recursion depth (internal)
 * @param prefix - Indentation prefix (internal)
 * @returns Formatted tree string
 */
async function buildDirectoryTree(
  dirPath: string,
  maxDepth: number,
  currentDepth: number = 0,
  prefix: string = "",
): Promise<string> {
  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  const filtered = entries.filter((e) => !CHAT_CONTEXT_PATTERN.test(e.name));
  filtered.sort((a, b) => a.name.localeCompare(b.name));

  const lines: string[] = [];

  for (const entry of filtered) {
    if (entry.isDirectory()) {
      lines.push(`${prefix}${entry.name}/`);
      if (currentDepth + 1 <= maxDepth) {
        const subtree = await buildDirectoryTree(
          path.join(dirPath, entry.name),
          maxDepth,
          currentDepth + 1,
          prefix + "  ",
        );
        lines.push(subtree);
      } else {
        lines.push(`${prefix}  ...`);
      }
    } else {
      lines.push(`${prefix}${entry.name}`);
    }
  }

  return lines.join("\n");
}

/**
 * Generate a .chat-context-{nodeId}.md file in the workspace directory
 * containing node information, execution log tail, and workspace file tree.
 *
 * @param params - Context generation parameters
 * @returns The absolute path to the generated context file
 */
export async function generateChatContext(params: ChatContextParams): Promise<string> {
  const { nodeId, nodeLabel, teamSlug, cleanLogPath, workspacePath } = params;

  // Read execution log (last 5000 chars or full if shorter)
  let logContent: string;
  try {
    logContent = await readTailChars(cleanLogPath, MAX_LOG_CHARS);
  } catch {
    logContent = "(No execution log available)";
  }

  // Build workspace directory tree (3 levels)
  let tree: string;
  try {
    tree = await buildDirectoryTree(workspacePath, MAX_TREE_DEPTH);
  } catch {
    tree = "(Unable to read workspace directory)";
  }

  // Assemble markdown
  const markdown = `# Chat Context

## Node Information
- **Label:** ${nodeLabel}
- **Team:** ${teamSlug}
- **Status:** PAUSED_FOR_REVIEW

## Previous Execution Summary
${logContent}

## Workspace Files
\`\`\`
${tree}
\`\`\`

## Instructions
You are reviewing the output of the previous execution. The user may ask questions, request changes, or discuss the results. Respond helpfully based on the context above.
`;

  const outputPath = path.join(workspacePath, `.chat-context-${nodeId}.md`);
  await fsp.writeFile(outputPath, markdown, "utf-8");

  logger.info("Chat context generated", { nodeId, outputPath });
  return outputPath;
}

/**
 * Delete a .chat-context-{nodeId}.md file from the workspace.
 * Logs a warning on failure but never throws.
 *
 * @param workspacePath - The workspace directory
 * @param nodeId - The node ID used in the filename
 */
export async function cleanupChatContext(workspacePath: string, nodeId: string): Promise<void> {
  const contextPath = path.join(workspacePath, `.chat-context-${nodeId}.md`);
  try {
    await fsp.unlink(contextPath);
    logger.info("Chat context cleaned up", { nodeId, contextPath });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn("Failed to clean up chat context (may not exist)", {
      nodeId,
      contextPath,
      error: message,
    });
  }
}
