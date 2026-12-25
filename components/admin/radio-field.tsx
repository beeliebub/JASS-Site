import { useId } from "react";

/** One of a few, all in view, with room to say what each of them means. */
export function RadioField<Value extends string>({ label, value, choices, onChange }: { label: string; value: Value; choices: Record<Value, { name: string; text?: string }>; onChange: (next: Value) => void }) {
  const id = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="field__label mb-1">{label}</legend>
      {(Object.entries(choices) as [Value, { name: string; text?: string }][]).map(([choice, { name, text }]) => (
        <label key={choice} className="check py-1 pointer-coarse:py-2.5">
          <input type="radio" name={id} checked={choice === value} onChange={() => onChange(choice)} aria-describedby={text && `${id}-${choice}`} />
          <span>
            {name}
            {text && (
              <span id={`${id}-${choice}`} className="field__note block">
                {text}
              </span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
