import type { ReactNode } from "react";
import { ChoicesEditor } from "@/components/admin/own-blocks/choices-editor";
import { newChoice, shortName, type DraftField } from "@/components/admin/own-blocks/draft";
import type { BlockFacts } from "@/components/admin/own-blocks/field-list";
import { canStayEmpty, KINDS, type Kind } from "@/components/admin/own-blocks/kinds";
import { calledField, PLACES } from "@/components/admin/own-blocks/problems";
import { Notice } from "@/components/admin/page-parts";
import { CheckField, SelectField, TextField } from "@/components/ui/field";

type FieldFormProps = {
  field: DraftField;
  /** The fields beside it, which need placeholders of their own. */
  siblings: DraftField[];
  /** Rows can't have rows inside them. */
  inRow: boolean;
  onChange: (next: DraftField) => void;
  facts: BlockFacts;
  /** The fields of its rows. */
  children: ReactNode;
};

/** Everything there is to say about one field. */
export function FieldForm({ field, siblings, inRow, onChange, facts, children }: FieldFormProps) {
  const { id, label, kind, storedKind } = field;
  const set = (change: Partial<DraftField>) => onChange({ ...field, ...change });
  const errorAt = (place: string) => facts.problems.find(({ at }) => at === place)?.text;

  function rename(next: string) {
    // A placeholder that pages or the HTML already count on must stay the same.
    const settled = field.stored || facts.used.has(field.key);
    set({ label: next, key: settled ? field.key : shortName(next, siblings.map(({ key }) => key)) });
  }

  const kinds = (Object.keys(KINDS) as Kind[]).filter((one) => !inRow || one !== "repeater");

  return (
    <div className="mt-2 mb-3 grid gap-5 border-l-2 border-line py-1 pl-4 sm:pl-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div id={PLACES.fieldName(id)}>
          <TextField label="Name" value={label} onChange={(event) => rename(event.target.value)} maxLength={200} autoComplete="off" autoFocus={!label} error={errorAt(PLACES.fieldName(id))} />
        </div>
        <SelectField
          label="Kind"
          value={kind}
          hint={KINDS[kind].text}
          onChange={(event) => {
            const next = event.target.value as Kind;
            set({ kind: next, choices: next === "select" && field.choices.length === 0 ? [newChoice([])] : field.choices });
          }}
        >
          {kinds.map((one) => (
            <option key={one} value={one}>
              {KINDS[one].name}
            </option>
          ))}
        </SelectField>
      </div>
      {storedKind && storedKind !== kind && facts.pageCount > 0 && (
        <Notice tone="warning">
          <p>As soon as you save, this field is empty on every page where what stands in it doesn’t fit the new kind.</p>
        </Notice>
      )}

      {kind === "number" && (
        <div id={PLACES.limits(id)} className="grid gap-5 sm:grid-cols-2">
          <TextField label="Smallest number" type="number" step="any" value={field.min} onChange={(event) => set({ min: event.target.value })} hint="Empty means any." error={errorAt(PLACES.limits(id))} />
          <TextField label="Largest number" type="number" step="any" value={field.max} onChange={(event) => set({ max: event.target.value })} hint="Empty means any." />
        </div>
      )}
      {kind === "select" && (
        <div id={PLACES.choices(id)}>
          <ChoicesEditor id={id} fieldName={calledField(field)} choices={field.choices} onChange={(choices) => set({ choices })} withShortForms={facts.ownHtml} error={errorAt(PLACES.choices(id))} />
        </div>
      )}
      {kind === "repeater" && (
        <div role="group" aria-label={`Fields in every row of “${calledField(field)}”`}>
          <p className="field__label mb-3.5">In every row</p>
          {children}
          {errorAt(PLACES.addField(id)) && (
            <p role="alert" className="field__error mt-2">
              {errorAt(PLACES.addField(id))}
            </p>
          )}
        </div>
      )}
      {kind === "link" && !facts.ownHtml && <CheckField label="Opens in a new tab" checked={field.newTab} onChange={(event) => set({ newTab: event.target.checked })} />}
      {canStayEmpty(kind) && <CheckField label="Can’t be left empty" checked={field.required} onChange={(event) => set({ required: event.target.checked })} />}
      <TextField label="Hint" value={field.hint} onChange={(event) => set({ hint: event.target.value })} maxLength={500} hint="Stands beside the field for whoever fills it in. It can stay empty." />
    </div>
  );
}
