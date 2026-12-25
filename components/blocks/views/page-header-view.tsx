import type { ReactNode } from "react";
import type { BlockViewProps } from "@/components/blocks/types";
import { titleSize } from "@/components/blocks/views/title-size";
import { InlineText } from "@/components/inline-text";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Plate } from "@/components/plates/plate";
import { Title, Words } from "@/components/words";
import type { PlateName } from "@/lib/plates/names";
import { pagePath } from "@/lib/routes";
import type { Tone } from "@/lib/themes";
import type { WikiPageReference } from "@/lib/wiki-links";

type PageHeaderProps = {
  tone?: Tone;
  /** The pages above this one, as the way back to them. */
  above?: readonly WikiPageReference[];
  eyebrow?: ReactNode;
  heading: string;
  /** The editor's field, in place of the title it changes. */
  headingField?: ReactNode;
  description?: ReactNode;
  plate?: PlateName;
};

export function PageHeaderFrame({ tone = "neutral", above = [], eyebrow, heading, headingField, description, plate }: PageHeaderProps) {
  return (
    <section className={`cover tone-${tone}`}>
      <div className="wrap">
        <div className="cover__text">
          {(above.length > 0 || eyebrow) && (
            <div className="cover__kind">
              {above.length > 0 && (
                <nav aria-label="Breadcrumb">
                  {above.map(({ slug, title }) => (
                    <PanelAwareLink key={slug} href={pagePath(slug)}>
                      <Words>{title}</Words>
                    </PanelAwareLink>
                  ))}
                </nav>
              )}
              {eyebrow && <p>{eyebrow}</p>}
            </div>
          )}
          <h1 {...titleSize(heading)}>{headingField ?? <Title>{heading}</Title>}</h1>
          {description && <p className="cover__lead">{description}</p>}
        </div>
        {plate && (
          <div className="cover__plate">
            <Plate name={plate} />
          </div>
        )}
      </div>
    </section>
  );
}

export function PageHeaderView({ data: { tone, eyebrow, heading, description, plate }, references: { pagesAbove } }: BlockViewProps<"pageHeader">) {
  return (
    <PageHeaderFrame
      tone={tone}
      above={pagesAbove}
      eyebrow={eyebrow && <Words>{eyebrow}</Words>}
      heading={heading}
      description={description && <InlineText>{description}</InlineText>}
      plate={plate}
    />
  );
}
