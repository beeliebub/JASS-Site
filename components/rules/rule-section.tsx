import type { CSSProperties, ReactNode } from "react";
import { Section } from "@/components/blocks/section";

/** Rules are looked up by their number. Steps are followed from the first to the last, so they stand along a way. */
export type RuleLayout = "rules" | "steps";

type RuleSectionProps = {
  id: string;
  layout: RuleLayout;
  title?: ReactNode;
  description?: ReactNode;
  /** The titles of its rules: they decide how steps are laid out. */
  titles: readonly string[];
  /** Editor only: moves and deletes the section. */
  controls?: ReactNode;
  /** List items. */
  children: ReactNode;
  footer?: ReactNode;
};

/** One section of a rules block. The text slots take nodes, so the editor puts its fields into the very markup visitors get. */
export function RuleSectionFrame({ id, layout, title, description, titles, controls, children, footer }: RuleSectionProps) {
  const across = titles.length <= 4 && titles.every((text) => text.length <= 40);
  return (
    <Section
      id={id}
      follow={layout === "rules"}
      margin={
        (title || description) && (
          <>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
            {controls}
          </>
        )
      }
    >
      {titles.length > 0 && (
        // Two steps don't fill the width: with columns that wide they would lose each other.
        <ol className={layout === "rules" ? "rules" : `trail ${across ? "trail--across" : ""}`} style={{ "--columns": Math.max(3, titles.length) } as CSSProperties}>
          {children}
        </ol>
      )}
      {footer}
    </Section>
  );
}

type RuleItemProps = {
  layout: RuleLayout;
  number: number;
  /** One level below the title of its section, if that has one. */
  heading: "h2" | "h3";
  title: ReactNode;
  description: ReactNode;
  controls?: ReactNode;
};

export function RuleItem({ layout, number, heading: Heading, title, description, controls }: RuleItemProps) {
  const [item, id] = layout === "rules" ? ["rule", `rule-${number}`] : ["step", undefined];
  return (
    <li id={id} className={item}>
      <span className={`${item}__number`}>{number}</span>
      <Heading className={`${item}__title`}>{title}</Heading>
      <p className={`${item}__text`}>{description}</p>
      {controls}
    </li>
  );
}
