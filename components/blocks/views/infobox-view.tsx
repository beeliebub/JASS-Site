import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { Plate } from "@/components/plates/plate";
import { Picture } from "@/components/ui/picture";
import { Title, Words } from "@/components/words";

type InfoboxFrameProps = {
  id: string;
  title: ReactNode;
  picture?: ReactNode;
  rows: { key?: number; label: ReactNode; value: ReactNode; controls?: ReactNode }[];
  footer?: ReactNode;
};

/** The facts of an article. Beside one, the page puts them into its right column (components/pages/article-groups.ts). */
export function InfoboxFrame({ id, title, picture, rows, footer }: InfoboxFrameProps) {
  return (
    <Section flow>
      <aside aria-labelledby={`${id}-title`} className="facts">
        {picture && <div className="facts__picture">{picture}</div>}
        <h2 id={`${id}-title`}>{title}</h2>
        {rows.length > 0 && (
          <dl>
            {rows.map(({ key, label, value, controls }, index) => (
              <div key={key ?? index}>
                <dt>{label}</dt>
                <dd>{value}</dd>
                {controls && <dd className="facts__controls">{controls}</dd>}
              </div>
            ))}
          </dl>
        )}
        {footer}
      </aside>
    </Section>
  );
}

export function InfoboxPicture({ src }: { src: string }) {
  return <Picture src={src} alt="" width={640} height={480} sizes="(width < 48rem) 100vw, 320px" />;
}

export function InfoboxView({ id, data: { title, image, plate, rows } }: BlockViewProps<"infobox">) {
  return (
    <InfoboxFrame
      id={id}
      title={<Title>{title}</Title>}
      picture={image ? <InfoboxPicture src={image} /> : plate && <Plate name={plate} />}
      rows={rows.map(({ label, value }) => ({ label: <Words>{label}</Words>, value: <InlineText>{value}</InlineText> }))}
    />
  );
}
