/**
 * Sentinel encoding for prompt-only workflow nodes.
 *
 * A workflow node is a "prompt node" — a pure-prompt step with no team
 * backing — when its `teamSlug` or `teamId` equals `PROMPT_SENTINEL`. This
 * mirrors the client-side convention set in the Round 1 canvas redesign
 * and keeps the Workflow / WorkflowNode Mongoose schema unchanged.
 *
 * Detection is duplicated here (vs. the client) because the server runs
 * independently of the React bundle. Both sides SHALL agree on the sentinel
 * string.
 */

export const PROMPT_SENTINEL = "__prompt__";

export interface PromptNodeCheckable {
  teamId?: string | null;
  teamSlug?: string | null;
}

/**
 * Return true when the given WorkflowNode / RunNode / snapshot node is a
 * prompt-only node. Handles missing fields (legacy rows saved before the
 * sentinel convention) as non-prompt.
 */
export function isPromptNode(node: PromptNodeCheckable | null | undefined): boolean {
  if (!node) return false;
  return node.teamSlug === PROMPT_SENTINEL || node.teamId === PROMPT_SENTINEL;
}
