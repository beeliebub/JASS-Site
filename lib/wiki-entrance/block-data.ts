import type { FieldError } from "@/lib/api-response";
import { MAX_MARKDOWN } from "@/lib/text-limits";
import { blockDataSchemas, parseBlockData } from "@/lib/validation/blocks";
import { isWikiSlug, WIKI_ROOT_SLUG, type WikiEditableBlockType } from "@/lib/validation/wiki";
import { isRecord, textsIn } from "@/lib/wiki-entrance/read";
import { refusedTexts } from "@/lib/wiki-entrance/text-rules";

/** Checking what a request wants a block to hold, down to the last field. */

export type BlockData = Record<string, unknown>;
type Checked<T> = ({ ok: true } & T) | { ok: false; issues: FieldError[] };

export function issue(field: string, message: string, code = "custom"): FieldError {
  return { field, message, code };
}

/** Lists what a schema left out of `input`. Zod drops unknown fields without
 * a word, and the model would believe that they had been saved. */
function droppedFields(input: unknown, output: unknown, path: string): FieldError[] {
  if (Array.isArray(input)) {
    const items = Array.isArray(output) ? output : [];
    return input.flatMap((item, index) => droppedFields(item, items[index], `${path}.${index}`));
  }
  if (isRecord(input)) {
    const kept = isRecord(output) ? output : {};
    return Object.entries(input).flatMap(([key, value]) =>
      Object.hasOwn(kept, key)
        ? droppedFields(value, kept[key], `${path}.${key}`)
        : [issue(`${path}.${key}`, "This field does not exist here.", "unrecognized_keys")],
    );
  }
  return [];
}

/** Lays `change` over `current` (null removes a field) and validates the
 * result against the block type's own schema. `known` are unseen characters
 * that the page has already (text-rules.ts). */
export function checkBlockData(
  type: WikiEditableBlockType,
  current: BlockData,
  change: BlockData,
  path: string,
  known: ReadonlySet<string>,
): Checked<{ data: BlockData }> {
  const knownFields = Object.keys(blockDataSchemas[type].shape);
  const unknown = Object.keys(change).filter((key) => !knownFields.includes(key));
  if (unknown.length > 0) {
    const message = `Unknown field. A ${type} block has: ${knownFields.join(", ")}.`;
    return { ok: false, issues: unknown.map((key) => issue(`${path}.${key}`, message, "unrecognized_keys")) };
  }

  const merged = { ...current, ...change };
  for (const key of Object.keys(change)) if (change[key] === null) delete merged[key];
  const parsed = parseBlockData(type, merged);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i) => issue([path, ...i.path].join("."), i.message, i.code)),
    };
  }

  const data = parsed.data as BlockData;
  const issues = Object.entries(change).flatMap(([key, value]) => (value === null ? [] : droppedFields(value, data[key], `${path}.${key}`)));
  issues.push(...refusedTexts(change, path, known));
  if (type === "wikiIndex" && typeof change.prefix === "string" && !isWikiSlug(change.prefix)) {
    issues.push(issue(`${path}.prefix`, `prefix must be "${WIKI_ROOT_SLUG}" or start with "${WIKI_ROOT_SLUG}/".`));
  }
  // Pictures inside a Markdown text are found by drawing it (drawing.ts).
  if (data.image !== undefined && data.image !== current.image) {
    issues.push(issue(`${path}.image`, "Pictures are added by a person, in the browser. This one can stay or go."));
  }
  return issues.length > 0 ? { ok: false, issues } : { ok: true, data };
}

/** Compared after both sides went through the schema, so that neither key
 * order nor a leftover field counts as a difference. */
export function sameData(a: BlockData, b: BlockData): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

type Replacement = { find: string; with: string };

/** The same value with every text in it, however deeply nested, put through `change`. */
function mapTexts(value: unknown, change: (text: string) => string): unknown {
  if (typeof value === "string") return change(value);
  if (Array.isArray(value)) return value.map((item) => mapTexts(item, change));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, mapTexts(field, change)]));
  return value;
}

/**
 * Applies exact replacements to the texts of a block and returns the fields
 * that differ afterwards. Each has to match one single place in the block: a
 * text that occurs twice is a guess, not an edit.
 */
export function replaceInTexts(current: BlockData, replacements: Replacement[], path: string): Checked<{ change: BlockData }> {
  let data = current;
  for (const [index, { find, with: replacement }] of replacements.entries()) {
    const found = textsIn(data).reduce((sum, text) => sum + text.split(find).length - 1, 0);
    if (found !== 1) {
      const message =
        found === 0
          ? "Not found. Copy the text exactly as it stands in one of the block's texts, including spaces and line breaks."
          : `Found ${found} times. Include more of the surrounding text so that it matches once.`;
      return { ok: false, issues: [issue(`${path}.${index}.find`, message)] };
    }
    data = mapTexts(data, (text) => text.split(find).join(replacement)) as BlockData;
    // Checked after every step: fifty replacements that each add the longest
    // text allowed would otherwise make each other's search slower and slower.
    if (textsIn(data).some((text) => text.length > MAX_MARKDOWN)) {
      const message = `The text would get longer than ${MAX_MARKDOWN} characters. Split it into two blocks or pages.`;
      return { ok: false, issues: [issue(`${path}.${index}.with`, message)] };
    }
  }
  return { ok: true, change: Object.fromEntries(Object.entries(data).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(current[key]))) };
}
