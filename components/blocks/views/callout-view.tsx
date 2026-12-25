import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import type { Tone } from "@/lib/themes";

/** The kinds of notices. The sign is for the eye, the name for screen readers and for whoever chooses one. */
export const NOTICE_KINDS: Record<Tone, { name: string; sign?: string }> = {
  neutral: { name: "Plain" },
  primary: { name: "Tip", sign: "+" },
  accent: { name: "Important", sign: "!" },
  info: { name: "Good to know", sign: "i" },
  warning: { name: "Warning", sign: "!" },
  danger: { name: "Danger", sign: "!" },
};

export function CalloutFrame({ tone, children }: { tone: Tone; children: ReactNode }) {
  const { name, sign } = NOTICE_KINDS[tone];
  return (
    <Section flow className="section--notice">
      <div className={`callout tone-${tone}`}>
        {sign && (
          <span className="callout__sign">
            <span aria-hidden="true">{sign}</span>
            <span className="sr-only">{name}:</span>
          </span>
        )}
        <p>{children}</p>
      </div>
    </Section>
  );
}

export function CalloutView({ data: { variant, body } }: BlockViewProps<"callout">) {
  return (
    <CalloutFrame tone={variant}>
      <InlineText>{body}</InlineText>
    </CalloutFrame>
  );
}
