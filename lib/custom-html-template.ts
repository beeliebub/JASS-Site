import { isValues, rowFields } from "@/lib/block-field-defaults";

/** A field, as far as a template has to know it. */
export type CustomHtmlTemplateField = { key: string; fieldType: string; config?: unknown };

export type CustomHtmlInterpolationOptions = Readonly<{
  /** Rich text is safe HTML only when the caller supplies a sanitizing renderer. */
  renderRichText?: (markdown: string) => string;
}>;

const LOOP_PATTERN = /{{\s*#each\s+([^{}\s]+)\s*}}([\s\S]*?){{\s*\/each\s*}}/g;
const PLACEHOLDER_PATTERN = /{{\s*([^{}]+?)\s*}}/g;
const FIELD_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What stands between the braces, in the sequence it comes in. */
const tokensIn = (html: string) => [...html.matchAll(PLACEHOLDER_PATTERN)].map(([, token]) => token.trim());

/** Every name a template uses, whether for a value or for a loop. */
export const namesIn = (template: string) => new Set(tokensIn(template).map((token) => token.replace(/^#each\s+/, "")));

/** How braces, loops and quotes are used, whatever fields there are. */
function grammarProblems(template: string): string[] {
  const problems: string[] = [];
  const open: string[] = [];

  for (const token of tokensIn(template)) {
    const loop = /^#each\s+(\S+)$/.exec(token)?.[1];
    if (loop) {
      if (open.length > 0) problems.push(`Repeating rows can’t stand inside other repeating rows. Write {{/each}} before {{#each ${loop}}} begins.`);
      open.push(loop);
    } else if (token === "/each") {
      if (!open.pop()) problems.push("There is a {{/each}} without an {{#each …}} before it.");
    } else if (!FIELD_KEY_PATTERN.test(token)) {
      problems.push(`{{${token}}} is no placeholder. They have only small letters, numbers and hyphens.`);
    }
  }
  if (open.length > 0) problems.push(`{{#each ${open[0]}}} is never closed. Write {{/each}} behind the part that repeats.`);

  // Placeholders turn into spaces, so that whatever is left over is found at its place. In CSS, two closing braces in a row are nothing unusual.
  const rest = template
    .replace(PLACEHOLDER_PATTERN, (placeholder) => " ".repeat(placeholder.length))
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, (css) => css.replaceAll("}}", "  "));
  const leftOver = rest.search(/{{|}}/);
  if (leftOver >= 0) {
    problems.push(`A brace is missing or left over at “${template.slice(leftOver, leftOver + 24).split("\n")[0]}”. A placeholder has two on each side, like {{heading}}.`);
  }

  const bare = /<[^>]*\s[\w:-]+\s*=\s*[^\s"'<>`]*{{\s*([^{}]+?)\s*}}/.exec(template)?.[1];
  if (bare) problems.push(`{{${bare}}} stands inside a tag without quotes. Write them around it, as in class="{{${bare}}}".`);
  return problems;
}

function insideTag(html: string, key: string): boolean {
  const name = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`<[^>]*\\s[\\w:-]+\\s*=\\s*(["'])[^"']*{{\\s*${name}\\s*}}[^"']*\\1`, "i").test(html);
}

/** Whether every placeholder in one part of the template, outside of all loops or inside of one, stands for something that is there. */
function referenceProblems(html: string, fields: readonly CustomHtmlTemplateField[], unknown: (key: string) => string): string[] {
  const known = new Map(fields.map((field) => [field.key, field]));
  const problems: string[] = [];
  for (const key of tokensIn(html).filter((token) => FIELD_KEY_PATTERN.test(token))) {
    const kind = known.get(key)?.fieldType;
    if (!kind) problems.push(unknown(key));
    else if (kind === "repeater") problems.push(`{{${key}}} has rows. Write {{#each ${key}}} in front of what repeats, and {{/each}} behind it.`);
  }
  for (const { key, fieldType } of fields) {
    if (fieldType === "richText" && insideTag(html, key)) problems.push(`{{${key}}} is a long text and brings its own HTML, so it can’t stand inside a tag.`);
  }
  return problems;
}

/**
 * Everything that is wrong with a template, in words for the person who writes
 * it. The editor shows this while they type, and the server saves nothing that
 * has a problem: on the pages it would only show as missing text. Placeholders
 * inside a tag need quotes, because without them no escaping is safe there.
 */
export function templateProblems(template: string, fields: readonly CustomHtmlTemplateField[]): string[] {
  const problems = grammarProblems(template);
  // With a loop left open, nobody can tell which fields work where.
  if (problems.length > 0) return [...new Set(problems)];
  problems.push(...referenceProblems(template.replace(LOOP_PATTERN, ""), fields, (key) => `There is no field for {{${key}}}. Add one, or correct the placeholder.`));
  for (const [, name, body] of template.matchAll(LOOP_PATTERN)) {
    const list = fields.find(({ key }) => key === name);
    if (list?.fieldType === "repeater") {
      problems.push(...referenceProblems(body, rowFields(list), (key) => `{{${key}}} can’t stand between {{#each ${name}}} and {{/each}}. Only the fields of the rows work there.`));
    } else {
      problems.push(`{{#each ${name}}} needs a field for repeating rows, and there is none with this name.`);
    }
  }
  return [...new Set(problems)];
}

/** Escapes a value for both HTML text and quoted attribute contexts. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function readOwnValue(data: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : undefined;
}

function stringifyScalar(fieldType: string, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (fieldType === "boolean") return value === true ? "true" : "";
  if (fieldType === "number") return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
  return typeof value === "string" ? value : "";
}

function interpolateScalars(
  fragment: string,
  fields: readonly CustomHtmlTemplateField[],
  data: Readonly<Record<string, unknown>>,
  options: CustomHtmlInterpolationOptions,
): string {
  const fieldsByKey = new Map(fields.map((field) => [field.key, field]));

  return fragment.replace(PLACEHOLDER_PATTERN, (_match, rawToken: string) => {
    const key = rawToken.trim();
    const field = fieldsByKey.get(key);
    if (!field) return "";
    const value = readOwnValue(data, key);

    if (field.fieldType === "richText") {
      const markdown = typeof value === "string" ? value : "";
      return options.renderRichText ? options.renderRichText(markdown) : escapeHtml(markdown);
    }

    return escapeHtml(stringifyScalar(field.fieldType, value));
  });
}

/**
 * Interpolates escaped scalar values and one-level repeater rows. Boolean
 * fields render `"true"` when enabled and an empty string when disabled;
 * nullish or non-finite numbers also render as an empty string. Rich text is
 * escaped as plain markdown unless a trusted sanitizing renderer is supplied.
 */
export function interpolateCustomHtmlTemplate(
  template: string,
  fields: readonly CustomHtmlTemplateField[],
  data: Readonly<Record<string, unknown>>,
  options: CustomHtmlInterpolationOptions = {},
): string {
  // Loops and what is between them are filled in separately, so that braces somebody typed into a row stay text.
  let html = "";
  let done = 0;
  for (const loop of template.matchAll(LOOP_PATTERN)) {
    const [whole, name, body] = loop;
    html += interpolateScalars(template.slice(done, loop.index), fields, data, options);
    done = loop.index + whole.length;

    const list = fields.find(({ key, fieldType }) => key === name && fieldType === "repeater");
    const rows = list && readOwnValue(data, name);
    if (!Array.isArray(rows)) continue;
    const itemFields = rowFields(list!);
    for (const row of rows.filter(isValues)) html += interpolateScalars(body, itemFields, row, options);
  }
  return html + interpolateScalars(template.slice(done), fields, data, options);
}
