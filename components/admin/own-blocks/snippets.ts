import type { OwnBlockBody } from "@/components/admin/own-blocks/draft";
import { parseItemFields } from "@/components/blocks/custom-fields/item-fields";
import { choiceOptions, fieldConfig } from "@/lib/block-field-defaults";
import { escapeHtml } from "@/lib/custom-html-template";

/** Ready pieces for whoever designs a block: HTML around a placeholder, and something to look at in every field. */

type Field = OwnBlockBody["fields"][number];

const placeholder = (key: string) => `{{${key}}}`;

/** A field as a piece of HTML that already works. */
export function snippetOf(field: Field, indent = ""): string {
  const { key, fieldType } = field;
  // Braces in the name of a field would look like a placeholder.
  const label = escapeHtml(field.label.replace(/[{}]/g, ""));
  switch (fieldType) {
    case "image":
      return `${indent}<img src="${placeholder(key)}" alt="">`;
    case "link":
      return `${indent}<a href="${placeholder(key)}">${label}</a>`;
    case "color":
      return `${indent}<div style="color: ${placeholder(key)}">${label}</div>`;
    case "richText":
      return `${indent}<div>${placeholder(key)}</div>`;
    case "repeater":
      return [
        `${indent}{{#each ${key}}}`,
        `${indent}  <div>`,
        ...parseItemFields(field.config).map((rowField) => snippetOf(rowField, `${indent}    `)),
        `${indent}  </div>`,
        `${indent}{{/each}}`,
      ].join("\n");
    default:
      return `${indent}<p>${placeholder(key)}</p>`;
  }
}

/** For a field that is still empty: every field once, one below the other. */
export const firstHtml = (fields: Field[]) => `<div>\n${fields.map((field) => snippetOf(field, "  ")).join("\n")}\n</div>\n`;

const EXAMPLE_PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 320"><path fill="#cfd6c4" d="M0 0h960v320H0z"/><path fill="#f8faf4" d="M720 48h64v64h-64z"/><path fill="#6f7a69" d="M0 320V240h96v-32h96v-32h96v32h96v32h192v-32h96v-32h96v64h96v32h96v48z"/></svg>',
)}`;

const EXAMPLE_COLORS = ["#13633a", "#165e9c", "#b92d18"];

/** Something to show in a field nobody has filled in yet: mostly its own name, so that it is clear which one stands where. */
function exampleOf(field: Field, row?: number): unknown {
  const { label } = field;
  const at = row ?? 0;
  switch (field.fieldType) {
    case "text":
      return row === undefined ? label : `${label} ${row + 1}`;
    case "richText":
      return row === undefined ? `**${label}** can have several paragraphs, words in *italics* and [links](#).\n\n- It can also have lists.\n- This is the second point.` : `${label} ${row + 1}, with a [link](#).`;
    case "number": {
      const { min, max } = fieldConfig(field);
      return Math.min(Math.max(12 + at, typeof min === "number" ? min : -Infinity), typeof max === "number" ? max : Infinity);
    }
    case "boolean":
      return at % 2 === 0;
    case "color":
      return EXAMPLE_COLORS[at];
    case "image":
      return EXAMPLE_PICTURE;
    case "link":
      return "#";
    case "select": {
      const options = choiceOptions(field);
      return options[at % options.length]?.value ?? "";
    }
    case "repeater":
      return [0, 1, 2].map((index) => exampleData(parseItemFields(field.config), index));
  }
}

export const exampleData = (fields: Field[], row?: number): Record<string, unknown> => Object.fromEntries(fields.map((field) => [field.key, exampleOf(field, row)]));
