import type { ReactNode } from "react";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Plate } from "@/components/plates/plate";
import type { PlateName } from "@/lib/plates/names";

type FeatureCardProps = {
  /** What a link to this entry ends in. */
  id: string;
  number: number;
  plate: PlateName;
  /** One level below the heading of the block, if it has one. */
  heading: "h2" | "h3";
  kind?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  /** The article about it. Without one there is no link, and nothing that looks like one. */
  href?: string | null;
  accent?: boolean;
  controls?: ReactNode;
};

/** An entry of the guide. The text slots take nodes, so the editor puts its fields into the very markup visitors get. */
export function FeatureCard({ id, number, plate, heading: Heading, kind, title, description, href, accent, controls }: FeatureCardProps) {
  return (
    <li id={id} className="entry">
      <div className="entry__plate">
        <Plate name={plate} marks />
      </div>
      <div className="entry__words">
        <Heading className="entry__title">
          <span className={`number ${accent ? "tone-accent" : ""}`}>{number}</span>
          {href ? <PanelAwareLink href={href}>{title}</PanelAwareLink> : <span>{title}</span>}
        </Heading>
        {kind && <p className="entry__kind">{kind}</p>}
        <p className="entry__text">{description}</p>
      </div>
      {controls}
    </li>
  );
}
