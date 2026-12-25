import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { Words } from "@/components/words";
import type { Tone } from "@/lib/themes";

export function AccordionFrame({ tone, children, footer }: { tone: Tone; children: ReactNode; footer?: ReactNode }) {
  return (
    <Section flow>
      <ul className={`folds tone-${tone}`}>{children}</ul>
      {footer}
    </Section>
  );
}

/** A question whose answer always shows, for the editor: fields inside a `summary` would open and close it. */
export function OpenQuestion({ question, answer, controls }: { question: ReactNode; answer: ReactNode; controls: ReactNode }) {
  return (
    <li className="fold fold--open">
      <div className="fold__question">{question}</div>
      <div className="fold__answer">{answer}</div>
      {controls}
    </li>
  );
}

/** Native details elements: they open without any script, and the browser's page search finds closed answers. */
export function AccordionView({ data: { tone = "neutral", items } }: BlockViewProps<"accordion">) {
  if (items.length === 0) return null;
  return (
    <AccordionFrame tone={tone}>
      {items.map(({ question, answer }, index) => (
        <li key={index}>
          <details className="fold" open={index === 0}>
            <summary className="fold__question">
              <Words>{question}</Words>
            </summary>
            <div className="fold__answer">
              <InlineText>{answer}</InlineText>
            </div>
          </details>
        </li>
      ))}
    </AccordionFrame>
  );
}
