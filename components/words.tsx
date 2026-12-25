import type { ReactNode } from "react";
import { splitAtWholeWords, typeset } from "@/lib/typeset";

/** A text from the database, set in type (lib/typeset.ts). For titles, `longest` can be more: "Whack-a-Mole" stays in one piece. */
export function Words({ children, longest }: { children: string; longest?: number }): ReactNode {
  return splitAtWholeWords(typeset(children), longest).map(({ text, whole }, index) =>
    whole ? (
      <span key={index} className="whole">
        {text}
      </span>
    ) : (
      text
    ),
  );
}

/** The same for a title: it has large letters and few words, so more of them have to stay whole. */
export function Title({ children }: { children: string }): ReactNode {
  return <Words longest={14}>{children}</Words>;
}
