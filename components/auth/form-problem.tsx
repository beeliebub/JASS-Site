import type { ReactNode } from "react";

// Defined out here, so that it stays the same function and React calls it only when the message appears.
const takeFocus = (message: HTMLElement | null) => message?.focus();

/** Why a form was refused, where no single field is to blame. It takes the focus, so that nobody has to look for it. */
export function FormProblem({ children }: { children: ReactNode }) {
  return (
    <p ref={takeFocus} tabIndex={-1} role="alert" className="field__error">
      {children}
    </p>
  );
}
