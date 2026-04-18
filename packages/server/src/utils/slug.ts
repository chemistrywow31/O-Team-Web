import { TeamModel } from "../models/team.model.js";

const MAX_SLUG_LENGTH = 100;
const MAX_SLUG_SUFFIX = 99;

/**
 * Convert a name string to a kebab-case slug.
 *
 * Lowercases, replaces spaces and special chars with hyphens,
 * removes non-alphanumeric-hyphen chars, collapses multiple hyphens,
 * trims hyphens from ends, and truncates to 100 chars.
 * Returns "untitled" if the result is empty.
 *
 * @param name - The name to slugify
 * @returns A kebab-case slug string
 */
export function slugify(name: string): string {
  let slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "") // remove non-alphanumeric except spaces and hyphens
    .replace(/[\s]+/g, "-") // replace whitespace with hyphens
    .replace(/-+/g, "-") // collapse multiple hyphens
    .replace(/^-+|-+$/g, ""); // trim leading/trailing hyphens

  if (slug.length === 0) {
    return "untitled";
  }

  slug = slug.slice(0, MAX_SLUG_LENGTH);

  return slug;
}

/**
 * Generate a unique slug by checking against existing Team documents.
 *
 * Calls slugify on the base name, then queries the database for collisions.
 * If the slug exists, appends -2, -3, etc. up to -99.
 * Throws an error if no unique slug can be generated.
 *
 * @param baseName - The base name to generate a slug from
 * @returns A unique slug string
 * @throws Error if all 99 slug variants are taken
 */
export async function generateUniqueSlug(baseName: string): Promise<string> {
  const baseSlug = slugify(baseName);

  const existing = await TeamModel.findOne({ slug: baseSlug });
  if (!existing) {
    return baseSlug;
  }

  for (let i = 2; i <= MAX_SLUG_SUFFIX; i++) {
    const candidate = `${baseSlug}-${i}`;
    const conflict = await TeamModel.findOne({ slug: candidate });
    if (!conflict) {
      return candidate;
    }
  }

  throw new Error("Could not generate unique slug");
}
