import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { FeatureCard } from "@/components/features/feature-card";
import { InlineText } from "@/components/inline-text";
import { Title, Words } from "@/components/words";
import { plateFor } from "@/lib/plates/names";
import { leadsNowhere } from "@/lib/routes";
import type { Tone } from "@/lib/themes";
import { cardAnchor } from "@/lib/wiki-entries";

type EntryGridProps = {
  heading?: ReactNode;
  tone?: Tone;
  /** The entries by name, for the list in the margin that jumps to them. */
  index: readonly { id: string; number: number; title: string }[];
  /** List items. */
  children: ReactNode;
  footer?: ReactNode;
};

export function EntryGrid({ heading, tone = "neutral", index, children, footer }: EntryGridProps) {
  // A single entry stands right beside the margin, so there is nothing to jump to.
  const listed = index.length > 1;
  return (
    <Section
      follow
      margin={
        (heading || listed) && (
          <>
            {heading && <h2>{heading}</h2>}
            {listed && (
              // Numbers run through all lists of a page, so no name is given twice.
              <nav aria-label={`Entries ${index[0].number} to ${index[index.length - 1].number}`} className="entry-index">
                <ol>
                  {index.map(({ id, number, title }) => (
                    <li key={id} value={number}>
                      <a href={`#${id}`}>
                        <span className="number">{number}</span>
                        <span>
                          <Title>{title}</Title>
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
          </>
        )
      }
    >
      {index.length > 0 && <ol className={`entries tone-${tone}`}>{children}</ol>}
      {footer}
    </Section>
  );
}

export function FeatureGridView({ id: blockId, data: { heading, tone }, references: { features, firstNumbers, openPages } }: BlockViewProps<"featureGrid">) {
  const open = new Set(openPages.map(({ slug }) => slug));
  const entries = (features[blockId] ?? []).map((feature, index) => ({ ...feature, anchor: cardAnchor(feature), number: firstNumbers[blockId] + index }));
  if (entries.length === 0) return null;
  return (
    <EntryGrid heading={heading && <Title>{heading}</Title>} tone={tone ?? undefined} index={entries.map(({ anchor, number, title }) => ({ id: anchor, number, title }))}>
      {entries.map(({ id, anchor, number, eyebrow, title, description, icon, accent, href }) => (
        <FeatureCard
          key={id}
          id={anchor}
          number={number}
          plate={plateFor(icon)}
          heading={heading ? "h3" : "h2"}
          kind={eyebrow && <Words>{eyebrow}</Words>}
          title={<Title>{title}</Title>}
          description={<InlineText>{description}</InlineText>}
          accent={accent}
          // An entry can be there before its article is published.
          href={href && !leadsNowhere(href, open) ? href : null}
        />
      ))}
    </EntryGrid>
  );
}
