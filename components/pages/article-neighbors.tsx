import { PanelAwareLink } from "@/components/panel-aware-link";
import { Title } from "@/components/words";

type Neighbor = { href: string; title: string };

/** At the end of an article or a post: on to the one before and the one after it. */
export function ArticleNeighbors({ label, before, after }: { label: string; before?: Neighbor; after?: Neighbor }) {
  if (!before && !after) return null;
  const link = ({ href, title }: Neighbor, words: string, className: string) => (
    <PanelAwareLink href={href} className={className}>
      <small>{words}</small>{" "}
      <strong>
        <Title>{title}</Title>
      </strong>
    </PanelAwareLink>
  );
  return (
    <nav aria-label={label} className="wrap">
      <div className="neighbors">
        {before && link(before, "Before this", "neighbors__before")}
        {after && link(after, "After this", "neighbors__after")}
      </div>
    </nav>
  );
}
