import type { FieldError } from "@/lib/api-response";
import { isRecord } from "@/lib/wiki-entrance/read";

/** Control characters, characters without a width, those that turn the
 * direction of writing around, and what is left of one that broke on the way:
 * a reader, and an owner who checks the change, would see something else than
 * what is there. U+FE0F is fine, it gives an emoji its color. */
const UNSEEN_RE = /(?![\t\n\r\ufe0f])[\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}\u2028\u2029\ufff9-\ufffd]/gu;

export const unseenIn = (texts: readonly string[]): ReadonlySet<string> => new Set(texts.flatMap((text) => text.match(UNSEEN_RE) ?? []));

/** Refuses unseen characters in every text of a value, however deeply nested.
 * Those in `known` come from a person's text that is there already. They may
 * stay, or nobody could correct a word beside them. */
export function refusedTexts(value: unknown, path: string, known: ReadonlySet<string>): FieldError[] {
  if (typeof value === "string") {
    const found = [...unseenIn([value])].filter((sign) => !known.has(sign)).slice(0, 5);
    if (found.length === 0) return [];
    const names = found.map((sign) => `U+${sign.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`).join(", ");
    return [{ field: path, message: `Contains characters that nobody can see, or broken ones: ${names}. Write plain text, and save the file as UTF-8.`, code: "custom" }];
  }
  if (Array.isArray(value)) return value.flatMap((item, index) => refusedTexts(item, `${path}.${index}`, known));
  if (isRecord(value)) return Object.entries(value).flatMap(([key, item]) => refusedTexts(item, `${path}.${key}`, known));
  return [];
}
