import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { Title, Words } from "@/components/words";
import type { WikiHeading } from "@/lib/wiki-headings";

/** Links to places on this page that an admin has chosen. */
export function TocFrame({ heading, children, footer }: { heading?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <Section margin={heading && <h2>{heading}</h2>} flow={!heading}>
      <nav aria-label="On this page" className="toc toc--wide">
        <ol>{children}</ol>
      </nav>
      {footer}
    </Section>
  );
}

export function TocView({ data: { heading, items } }: BlockViewProps<"toc">) {
  if (items.length === 0) return null;
  return (
    <TocFrame heading={heading && <Title>{heading}</Title>}>
      {items.map(({ anchor, label }, index) => (
        <li key={index}>
          <a href={`#${anchor}`}>
            <Words>{label}</Words>
          </a>
        </li>
      ))}
    </TocFrame>
  );
}

/** The headings of an article as links. A part stands in a list inside the entry it belongs to, so a screen reader hears
 * the level, and a column can't break between them. */
export function HeadingList({ headings }: { headings: readonly WikiHeading[] }) {
  const entries: { heading: WikiHeading; parts: WikiHeading[] }[] = [];
  for (const heading of headings) {
    const entry = entries.at(-1);
    if (entry && heading.level > entry.heading.level) entry.parts.push(heading);
    else entries.push({ heading, parts: [] });
  }
  return (
    <ol>
      {entries.map(({ heading: { id, text }, parts }) => (
        <li key={id}>
          <a href={`#${id}`}>
            <Words>{text}</Words>
          </a>
          {parts.length > 0 && <HeadingList headings={parts} />}
        </li>
      ))}
    </ol>
  );
}
