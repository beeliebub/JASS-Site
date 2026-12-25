import { fieldsOf, isUndo, remembered, type Change, type Entry } from "@/components/admin/changes/history";
import type { Question } from "@/components/ui/dialog";
import { describeActor, describeSubject } from "@/lib/audit-log-summary";

/** The field that was changed, if it was only one. */
function onlyFieldOf(entry: Entry) {
  const [first, ...others] = fieldsOf(entry);
  return entry.action === "update" && others.length === 0 ? first : undefined;
}

/** What happened, as precisely as one word can say it. An undo is told apart from the change it took back, or the list would show the same line twice. */
function verbOf(entry: Entry): string {
  const back = isUndo(entry);
  if (entry.action === "create") return back ? "Brought back" : "Added";
  if (entry.action === "delete") return back ? "Took back" : "Deleted";
  const only = onlyFieldOf(entry);
  if (only?.field === "order") return back ? "Moved back" : "Moved";
  if (only?.field === "password") return "Changed the password of";
  if (only?.field === "published") return only.after === "Yes" ? "Published" : "Hid";
  return back ? "Changed back" : "Changed";
}

/** One entry, such as: Changed the page “Rules”. */
export function sentenceOf(entry: Entry): string {
  const only = onlyFieldOf(entry);
  if (only?.field === "editingEnabled") return only.after === "Yes" ? "Unlocked the site" : "Locked all changes";
  return `${verbOf(entry)} the ${describeSubject(entry)}`;
}

/** What the title of an entry says already. */
const IN_THE_TITLE = new Set(["order", "published", "password", "editingEnabled"]);

/** What was changed in one go is all about one page. A new address is among it as a change to the page and a forwarding from the old one, which is a page too. */
export const mainOf = (change: Change) => change.find(({ entityType, action }) => entityType === "Page" && action === "update") ?? change[0];

/** What exactly a small change was, such as "Color: Plain → Information". So several changes to the same thing can be told apart without opening them. */
export function gistOf([entry, ...others]: Change): string | null {
  if (others.length > 0) return `${countOf(others.length + 1)} ${isUndo(entry) ? "undone" : "made"} in one go`;
  const only = onlyFieldOf(entry);
  if (!only || IN_THE_TITLE.has(only.field)) return null;
  const versions = [only.before || "nothing", only.after || "nothing"];
  if (versions.some((text) => text.length > 40 || text.includes("\n"))) return null;
  // A text of the home page is all there is to its entry, and the title names it.
  return `${entry.entityType === "ContentBlock" ? "" : `${only.label}: `}${versions.join(" → ")}`;
}

export function titleOf(change: Change): string {
  const main = mainOf(change);
  if (change.length === 1) return sentenceOf(main);
  return `${isUndo(main) ? "Changed back" : "Changed"} the page${main.pageTitle ? ` “${main.pageTitle}”` : ""}`;
}

/** The message after an undo. */
export function undoneText(change: Change): string {
  const [first] = change;
  return change.length === 1 && first.action === "delete" ? `Brought back the ${describeSubject(first)}.` : `Undone: ${titleOf(change)}.`;
}

/** How many changes: "1 change", "12 changes". */
export const countOf = (changes: number) => `${changes} ${changes === 1 ? "change" : "changes"}`;

/** Things that hold others, which are deleted with them. */
const CONTAINERS = new Set(["Page", "Block", "NavItem", "RuleSection"]);

/** What is gone for good once it is deleted: secrets are never kept in the history, and files are deleted with it. */
const FINAL: Record<string, string> = {
  User: "Nobody can sign in with it anymore, and a deleted account can’t be brought back.",
  WikiKey: "The assistant that uses it is locked out at once, and a removed key can’t be brought back.",
  ResourcePack: "Its file is deleted too, so it can’t be brought back.",
  UploadedImage: "Its file is deleted too, so it can’t be brought back.",
};

/** What undoing a change means depends on what it was, so the button and the questions say it. */
export function undoWording(change: Change): { button: string; question: Question; changedSince: Question } {
  const [first] = change;
  const subject = describeSubject(first);
  if (change.length > 1) {
    const { pageTitle } = mainOf(change);
    const what = `${countOf(change.length)}${pageTitle ? ` to “${pageTitle}”` : ""}`;
    return {
      button: "Undo all",
      question: { title: `Undo all ${what}?`, text: "All of them are undone together, or none.", action: "Undo all" },
      changedSince: { title: "Some of this was changed again later", text: "Undo puts the older versions back and drops the newer ones.", action: "Undo all anyway", danger: true },
    };
  }
  if (first.action === "create") {
    const wayBack = FINAL[first.entityType] ?? "You can bring it back from this list.";
    const contents = CONTAINERS.has(first.entityType) ? "Everything in it goes with it. " : "";
    return {
      button: "Undo",
      question: { title: `Delete the ${subject}?`, text: `That undoes this change. ${contents}${wayBack}`, action: "Delete", danger: true },
      changedSince: { title: "This was changed again later", text: `What was written into it since goes too. ${wayBack}`, action: "Delete anyway", danger: true },
    };
  }
  if (first.action === "delete") {
    const question = { title: `Bring back the ${subject}?`, text: "It returns to its old place, with everything that was deleted with it.", action: "Bring back" };
    return { button: "Bring back", question, changedSince: question };
  }
  return {
    button: "Undo",
    question: { title: `Undo the change to the ${subject}?`, text: "Only what this change altered goes back to the way it was before.", action: "Undo" },
    changedSince: { title: "This was changed again later", text: "Undo puts the older version back and drops the newer one.", action: "Undo anyway", danger: true },
  };
}

/** The names that people have given in their accounts, by e-mail address. */
export type Names = Record<string, string>;

export const nameActor = (actor: string | null, viewer: string, names: Names) => (actor === viewer ? "You" : (names[actor ?? ""] ?? describeActor(actor)));

/** Everything somebody could remember of an entry. */
const textOf = remembered((entry) => {
  const contents = fieldsOf(entry).flatMap(({ before, after }) => [before, after]);
  return [sentenceOf(entry), entry.pageTitle ?? "", describeActor(entry.actorEmail), ...contents].join("\n").toLowerCase();
});

/** For the search. `words` in lower case. */
export const mentions = (change: Change, words: string, names: Names) =>
  change.some((entry) => textOf(entry).includes(words) || (names[entry.actorEmail ?? ""] ?? "").toLowerCase().includes(words));
