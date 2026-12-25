import type { ReactNode } from "react";
import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Plate } from "@/components/plates/plate";
import { Title, Words } from "@/components/words";
import type { PlateName } from "@/lib/plates/names";
import { leadsNowhere } from "@/lib/routes";
import type { Tone } from "@/lib/themes";

export const BANNER_SIGN = "go go--on-tone";

/** A band across the whole width. The text slots take nodes, so the editor puts its fields into the very markup visitors get. */
export function BannerFrame({ tone, heading, body, sign, plate }: { tone: Tone; heading: ReactNode; body?: ReactNode; sign?: ReactNode; plate?: PlateName }) {
  return (
    <section className={`banner tone-${tone} ${plate ? "banner--plate" : ""}`}>
      <div className="wrap">
        {plate && (
          <div className="banner__plate">
            <Plate name={plate} />
          </div>
        )}
        <div className="banner__text">
          <h2>{heading}</h2>
          {body && <p>{body}</p>}
        </div>
        {sign && <div className="banner__go">{sign}</div>}
      </div>
    </section>
  );
}

export function BannerView({ data: { tone = "neutral", heading, body, buttonLabel, buttonHref, plate }, references: { openPages } }: BlockViewProps<"ctaBanner">) {
  const open = new Set(openPages.map(({ slug }) => slug));
  return (
    <BannerFrame
      tone={tone}
      plate={plate}
      heading={<Title>{heading}</Title>}
      body={body && <InlineText>{body}</InlineText>}
      sign={
        !leadsNowhere(buttonHref, open) && (
          <PanelAwareLink href={buttonHref} className={BANNER_SIGN}>
            <span className="board">
              <span>
                <Words>{buttonLabel}</Words>
              </span>
            </span>
          </PanelAwareLink>
        )
      }
    />
  );
}
