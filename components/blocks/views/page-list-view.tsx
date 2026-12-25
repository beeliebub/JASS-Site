import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Title, Words } from "@/components/words";
import { pagePath } from "@/lib/routes";
import type { WikiPageReference } from "@/lib/wiki-links";

/** A list this short is read at a glance. Letters would only pull it apart. */
const FEWEST_FOR_LETTERS = 8;

export function PageListFrame({ label, heading, children }: { label: string; heading?: ReactNode; children: ReactNode }) {
  return (
    <Section margin={heading && <h2>{heading}</h2>} plain={!heading}>
      <nav aria-label={label}>{children}</nav>
    </Section>
  );
}

/** "Élan" stands under E, "3D maps" under #. */
function letterOf(title: string): string {
  const letter = title.trim().normalize("NFD").charAt(0).toUpperCase();
  return /\p{L}/u.test(letter) ? letter : "#";
}

/** Pages from A to Z, like the index at the back of a book. */
export function PageList({ pages, currentSlug }: { pages: readonly WikiPageReference[]; currentSlug: string }) {
  if (pages.length === 0) return <p className="text-muted">There are no pages here yet.</p>;

  const sorted = [...pages].sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  const link = ({ slug, title }: WikiPageReference) => (
    <li key={slug}>
      {slug === currentSlug ? (
        <span aria-current="page">
          <Words>{title}</Words>
        </span>
      ) : (
        <PanelAwareLink href={pagePath(slug)}>
          <Words>{title}</Words>
        </PanelAwareLink>
      )}
    </li>
  );
  if (sorted.length < FEWEST_FOR_LETTERS) return <ul className="index-list">{sorted.map(link)}</ul>;

  const groups: { letter: string; pages: WikiPageReference[] }[] = [];
  for (const page of sorted) {
    const letter = letterOf(page.title);
    if (groups.at(-1)?.letter !== letter) groups.push({ letter, pages: [] });
    groups.at(-1)?.pages.push(page);
  }
  return (
    <ul className="index-list index-list--letters">
      {groups.map(({ letter, pages: group }) => (
        <li key={letter}>
          <b>{letter}</b>
          <ul>{group.map(link)}</ul>
        </li>
      ))}
    </ul>
  );
}

export function PageListView({ id, data: { heading }, references: { pageLists, currentPageSlug } }: BlockViewProps<"wikiIndex">) {
  return (
    <PageListFrame label={heading || "Related pages"} heading={heading && <Title>{heading}</Title>}>
      <PageList pages={pageLists[id] ?? []} currentSlug={currentPageSlug} />
    </PageListFrame>
  );
}
