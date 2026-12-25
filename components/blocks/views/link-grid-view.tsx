import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockData, BlockViewProps, ReferenceData } from "@/components/blocks/types";
import { widestWord } from "@/components/blocks/views/title-size";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Plate } from "@/components/plates/plate";
import { Picture } from "@/components/ui/picture";
import { Title, Words } from "@/components/words";
import type { PlateName } from "@/lib/plates/names";
import { leadsNowhere, pageSlugOf } from "@/lib/routes";
import type { Tone } from "@/lib/themes";

export type SignData = BlockData<"linkGrid">["links"][number];

/**
 * A sign has the color of the page it leads to, unless the whole block has one of its own. Without a color it stays
 * white: that is a page with no cover, or another site.
 */
export function signTone(href: string, tone: Tone, tones: ReferenceData["tones"]): Tone | undefined {
  return tone === "neutral" ? tones[pageSlugOf(href) ?? ""] : tone;
}

type SignpostProps = {
  heading?: ReactNode;
  plate?: PlateName;
  titles: readonly string[];
  /** List items, each with one sign. */
  children: ReactNode;
};

/** The widest word that fits into the column for the titles (app/styles/blocks.css), in em. */
const WORD_BESIDE_TEXT = 6.4;

/** All signs of the block hang on one post. */
export function Signpost({ heading, plate, titles, children }: SignpostProps) {
  // Beside a title there is room for short words only. The signs stay alike, so one long title moves the texts of all.
  const long = titles.some((title) => title.length > 16 || widestWord(title) > WORD_BESIDE_TEXT);
  return (
    <Section
      plain={!heading}
      margin={
        (heading || plate) && (
          <>
            {heading && <h2>{heading}</h2>}
            {plate && (
              <div className="signs__plate">
                <Plate name={plate} />
              </div>
            )}
          </>
        )
      }
    >
      <ul className={`signs ${long ? "signs--long" : ""}`}>{children}</ul>
    </Section>
  );
}

export function signClass(tone: Tone | undefined): string {
  return `sign ${tone ? `tone-${tone}` : ""}`;
}

/** What is painted on a sign. The text slots take nodes, so the editor puts its fields into the very markup visitors get. */
export function SignBoard({ image, objectPosition, title, description }: Pick<SignData, "image" | "objectPosition"> & { title: ReactNode; description: ReactNode }) {
  return (
    <span className="board">
      {image && (
        // Large enough for a wide picture, of which only a square is shown.
        <Picture src={image} alt="" width={288} height={288} sizes="288px" className="sign__picture" style={objectPosition ? { objectPosition: `${objectPosition.x}% ${objectPosition.y}%` } : undefined} />
      )}
      <strong className="sign__title">{title}</strong>
      <span className="sign__text">{description}</span>
    </span>
  );
}

/** A sign to a page that is hidden would only lead to "not found", so visitors don't get it. */
export function LinkGridView({ data: { heading, tone = "neutral", plate, links }, references: { openPages, tones } }: BlockViewProps<"linkGrid">) {
  const open = new Set(openPages.map(({ slug }) => slug));
  const shown = links.filter(({ href }) => !leadsNowhere(href, open));
  if (shown.length === 0) return null;
  return (
    <Signpost heading={heading && <Title>{heading}</Title>} plate={plate} titles={shown.map(({ title }) => title)}>
      {shown.map(({ href, title, description, image, objectPosition }, index) => (
        <li key={index}>
          <PanelAwareLink href={href} className={signClass(signTone(href, tone, tones))}>
            <SignBoard image={image} objectPosition={objectPosition} title={<Title>{title}</Title>} description={<Words>{description}</Words>} />
          </PanelAwareLink>
        </li>
      ))}
    </Signpost>
  );
}
