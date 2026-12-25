"use client";

import { newChoice, shortName, type DraftChoice } from "@/components/admin/own-blocks/draft";
import { AddButton, RowControls } from "@/components/admin/list-controls";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { swapItems } from "@/lib/move-in-list";

const MOST_CHOICES = 50;

type ChoicesEditorProps = {
  /** Of the field that has these choices. */
  id: string;
  fieldName: string;
  choices: DraftChoice[];
  onChange: (choices: DraftChoice[]) => void;
  /** Shows what the placeholder of the field turns into. */
  withShortForms: boolean;
  error?: string;
};

/** What a field of the kind “Choice” offers. The short form is what pages store, so it stays when a stored choice gets another name. */
export function ChoicesEditor({ id, fieldName, choices, onChange, withShortForms, error }: ChoicesEditorProps) {
  const focusAfter = useFocusAfter(choices);
  const inputId = (choice: DraftChoice) => `${id}-choice-${choice.id}`;

  const rename = (choice: DraftChoice, label: string) => {
    const others = choices.filter((other) => other !== choice).map(({ value }) => value);
    onChange(choices.map((other) => (other === choice ? { ...choice, label, value: choice.stored ? choice.value : shortName(label, others) } : other)));
  };
  const add = () => {
    const choice = newChoice(choices);
    focusAfter(inputId(choice));
    onChange([...choices, choice]);
  };

  return (
    <fieldset className="min-w-0">
      <legend className="field__label mb-2">Choices</legend>
      <ol className="flex flex-col gap-3">
        {choices.map((choice, index) => {
          const name = choice.label.trim() || `Choice ${index + 1}`;
          return (
            <li key={choice.id} className="flex flex-wrap items-center gap-2">
              <input
                id={inputId(choice)}
                value={choice.label}
                onChange={(event) => rename(choice, event.target.value)}
                aria-label={`Choice ${index + 1} of “${fieldName}”`}
                aria-invalid={(error && !choice.label.trim()) || undefined}
                maxLength={200}
                autoComplete="off"
                className="control min-w-40 flex-1"
              />
              {withShortForms && choice.label.trim() && <code className="font-mono text-sm break-all text-muted">{choice.value}</code>}
              <RowControls
                name={name}
                index={index}
                count={choices.length}
                onMove={(direction) => onChange(swapItems(choices, index, index + (direction === "up" ? -1 : 1)))}
                onDelete={() => {
                  const neighbor = choices[index + 1] ?? choices[index - 1];
                  focusAfter(neighbor ? inputId(neighbor) : `${id}-add-choice`);
                  onChange(choices.filter((other) => other !== choice));
                }}
              />
            </li>
          );
        })}
      </ol>
      {error && (
        <p role="alert" className="field__error mt-2">
          {error}
        </p>
      )}
      {choices.length < MOST_CHOICES && (
        <AddButton id={`${id}-add-choice`} size="sm" className="mt-3" onClick={add}>
          Add a choice
        </AddButton>
      )}
    </fieldset>
  );
}
