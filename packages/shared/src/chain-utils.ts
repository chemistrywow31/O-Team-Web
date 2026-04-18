/**
 * Pure helpers shared across server and client for Prompt Chains.
 * Must not import any framework — keep runtime-agnostic.
 */

const NODE_REF_PATTERN = /\{\{\s*node\s*:\s*([a-zA-Z0-9_\-.]+)\s*\}\}/g;

/**
 * Slugify a title for step-id use. Matches O-Team CLI's `_slugify_name`:
 * lowercase, replace non-[a-z0-9-] with `-`, collapse runs, trim.
 */
export function slugifyForStepId(name: string): string {
  let slug = name.toLowerCase().trim();
  slug = slug.replace(/[^a-z0-9-]/g, "-");
  slug = slug.replace(/-+/g, "-");
  slug = slug.replace(/^-+|-+$/g, "");
  return slug || "step";
}

/**
 * Compute a stable step id in the CLI's `{NN}-{slug}` format.
 * The same function must be usable from both server (for persisted ids) and
 * client (for live id preview in the editor) to avoid drift.
 */
export function computeStepId(index: number, title: string): string {
  const n = (index + 1).toString().padStart(2, "0");
  const body = slugifyForStepId(title || String(index + 1));
  return `${n}-${body}`;
}

/**
 * Extract all `{{node:<id>}}` references appearing in the text.
 * Returns referenced ids in order of first appearance (deduplicated).
 */
export function extractNodeRefs(text: string): string[] {
  if (!text || !text.includes("{{")) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const match of text.matchAll(NODE_REF_PATTERN)) {
    const id = match[1];
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}
