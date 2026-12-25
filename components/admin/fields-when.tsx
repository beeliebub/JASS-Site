import type { ReactNode } from "react";

/** Fields that only sometimes apply. While they don't, they keep what was typed, aren't sent, and can't hold up saving. */
export function FieldsWhen({ when, label, children }: { when: boolean; label: string; children: ReactNode }) {
  return (
    <fieldset hidden={!when} disabled={!when} className="grid min-w-0 gap-5">
      <legend className="sr-only">{label}</legend>
      {children}
    </fieldset>
  );
}
