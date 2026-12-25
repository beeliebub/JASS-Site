import { bodyOf, type Draft, type DraftField } from "@/components/admin/own-blocks/draft";
import { templateProblems } from "@/lib/custom-html-template";

/** Something to put right before the block can be saved. `at` is the part of the editor where that happens, `open` the fields that have to be open for it. */
export type Problem = { text: string; at: string; open: string[] };

export const MOST_HTML = 50_000;

/** The ids of the parts of the editor that a problem can lead to. */
export const PLACES = {
  name: "own-block-name",
  addField: (inField?: string) => (inField ? `${inField}-rows` : "own-block-add"),
  html: "own-block-html",
  fieldName: (id: string) => `${id}-name`,
  choices: (id: string) => `${id}-choices`,
  limits: (id: string) => `${id}-limits`,
};

export const calledField = ({ label }: DraftField) => label.trim() || "New field";

function fieldProblems(field: DraftField, outer?: DraftField): Problem[] {
  const open = outer ? [outer.id, field.id] : [field.id];
  const name = `“${calledField(field)}”`;
  const problems: Problem[] = [];
  const add = (at: string, text: string) => problems.push({ text, at, open });

  if (!field.label.trim()) add(PLACES.fieldName(field.id), outer ? `A field in the rows of “${calledField(outer)}” has no name yet.` : "A field has no name yet.");
  if (field.kind === "number" && field.min !== "" && field.max !== "" && Number(field.min) > Number(field.max)) {
    add(PLACES.limits(field.id), `${name}: the smallest number is larger than the largest.`);
  }
  if (field.kind === "select") {
    if (field.choices.length === 0) add(PLACES.choices(field.id), `${name} has no choices yet.`);
    else if (field.choices.some(({ label }) => !label.trim())) add(PLACES.choices(field.id), `One of the choices of ${name} is empty.`);
  }
  if (field.kind === "repeater") {
    if (field.rowFields.length === 0) add(PLACES.addField(field.id), `The rows of ${name} have no fields yet.`);
    problems.push(...field.rowFields.flatMap((rowField) => fieldProblems(rowField, field)));
  }
  return problems;
}

export function htmlProblems(draft: Draft): string[] {
  const { html } = draft;
  if (!html.trim()) return ["The HTML is still empty."];
  if (html.length > MOST_HTML) return [`The HTML is ${(html.length - MOST_HTML).toLocaleString("en")} characters too long. ${MOST_HTML.toLocaleString("en")} fit.`];
  return templateProblems(html, bodyOf(draft).fields);
}

export function problemsOf(draft: Draft): Problem[] {
  const ownHtml = draft.look === "html";
  return [
    ...(draft.name.trim() ? [] : [{ text: "The block has no name yet.", at: PLACES.name, open: [] }]),
    ...(draft.fields.length > 0 || ownHtml ? [] : [{ text: "The block has no fields yet.", at: PLACES.addField(), open: [] }]),
    ...draft.fields.flatMap((field) => fieldProblems(field)),
    ...(ownHtml ? htmlProblems(draft).map((text) => ({ text, at: PLACES.html, open: [] })) : []),
  ];
}

/** What the site's own policy stops (proxy.ts). It can be saved, but on the pages nobody would ever see it work. */
const STOPPED: [RegExp, string][] = [
  [/<script\b/i, "Scripts don’t run here, so leave out the <script>."],
  [/<[^>]*\son[a-z]+\s*=|\bhref\s*=\s*["']?\s*javascript:/i, "onclick, its relatives and links that begin with javascript: do nothing, because scripts don’t run here."],
  [/<(?:iframe|frame|object|embed)\b/i, "Frames stay empty, also those of YouTube or Discord. Link to the other site instead."],
  [/<(?:video|audio)\b/i, "Videos and sounds from other sites don’t play. Link to them instead."],
  [/<link\b|@import\b|@font-face\b/i, "Style sheets and fonts from other sites are not loaded. Write the CSS into a <style>."],
  [/<form\b/i, "Forms lead nowhere: this site has nothing that would receive them."],
  [/(?:src\s*=\s*["']?|url\(\s*["']?)http:/i, "Pictures need an address that starts with https://."],
];

export const stoppedIn = (html: string) => STOPPED.filter(([pattern]) => pattern.test(html)).map(([, text]) => text);
