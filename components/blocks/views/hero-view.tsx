import type { CSSProperties, ReactNode } from "react";
import type { BlockData, BlockViewProps, ReferenceData, WikiEntry } from "@/components/blocks/types";
import { textWidth, titleSize } from "@/components/blocks/views/title-size";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { WorldPlate } from "@/components/plates/world-plate";
import { ServerStatusList } from "@/components/status/server-status-list";
import { CopyButton } from "@/components/ui/copy-button";
import { Title, Words } from "@/components/words";
import { isWorldPlace } from "@/lib/plates/names";
import { leadsNowhere } from "@/lib/routes";
import type { Tone } from "@/lib/themes";

export type HeroSign = NonNullable<BlockData<"hero">["buttons"]>[number];

/** What a welcome area without signs of its own leads to. */
export const DEFAULT_HERO_SIGNS: HeroSign[] = [
  { label: "Read the wiki", href: "/wiki", tone: "primary" },
  { label: "Read the rules", href: "/rules", tone: "neutral" },
];

/** On the yellow cover a sign is black or has only an outline. Every other color would fight with the cover. */
export function heroSignClass(tone: Tone): string {
  return `go ${tone === "primary" ? "tone-primary" : "tone-neutral"}`;
}

/** Up to here a name in one line is larger than a title in several. */
const WIDEST_NAME = 8;

/** A short name fills the cover, a longer one is as large as one line allows, and whole sentences are set like any other title. */
function nameSize(name: string): ReturnType<typeof titleSize> & { className?: string } {
  const width = textWidth(name);
  return width <= WIDEST_NAME ? { className: "hero__name", style: { "--name-width": width.toFixed(2) } as CSSProperties } : titleSize(name);
}

type HeroFrameProps = {
  name: string;
  tagline: ReactNode;
  address: string;
  /** The editor's fields, in place of the texts they change. */
  fields?: { name: ReactNode; address: ReactNode };
  /** List items, each with one sign. */
  signs: ReactNode;
  ownServer: ReferenceData["ownServer"];
  entries: readonly WikiEntry[];
};

export function HeroFrame({ name, tagline, address, fields, signs, ownServer, entries }: HeroFrameProps) {
  // Two numbers can't stand on the same thing, so a drawing that is used twice belongs to its first entry.
  const found = entries.filter(({ plate }, index) => isWorldPlace(plate) && entries.findIndex((entry) => entry.plate === plate) === index);
  return (
    <section className="cover cover--home tone-accent plate-and-key">
      <div className="wrap hero">
        <div className="hero__text">
          <h1 {...nameSize(name)}>{fields?.name ?? <Title>{name}</Title>}</h1>
          <p className="hero__lead">{tagline}</p>
          <div className="join" data-long={address.length > 27 || undefined} style={{ "--letters": address.length } as CSSProperties}>
            <div className="join__row">
              <span className="join__label">Minecraft server address</span>
              <span className="join__address" data-copied-text>
                {fields?.address ?? address}
              </span>
              <CopyButton text={address} label="Copy address" className="btn" />
            </div>
            <div className="join__state">
              {ownServer && <ServerStatusList servers={[{}]} own={ownServer.status} />}
              <span>Java Edition, on a computer</span>
            </div>
          </div>
          <ul className="hero__go">{signs}</ul>
        </div>
        <WorldPlate
          className="hero__plate"
          title="A piece of the world, drawn like a block that was cut out of the ground."
          numbers={Object.fromEntries(found.map(({ plate, number, href }) => [plate, { number, href }]))}
        />
      </div>
      {found.length > 0 && <HeroKey entries={found} />}
    </section>
  );
}

/** What the numbers in the drawing stand for. The drawing and this list light each other up (app/styles/plates.css). */
function HeroKey({ entries }: { entries: readonly WikiEntry[] }) {
  const { length } = entries;
  const many = length > 8;
  return (
    <div className={`key ${many ? "key--many" : ""}`}>
      <div className="wrap">
        <h2>{length === 1 ? "Find this in the drawing, then read about it in the wiki." : "Find these in the drawing, then read about them in the wiki."}</h2>
        {/* It reads downwards, so the number of rows has to be known: on a wide screen, and on one half as wide. */}
        <ol style={{ "--rows": Math.ceil(length / (many ? 5 : 4)), "--more-rows": Math.ceil(length / (many ? 3 : 2)) } as CSSProperties}>
          {entries.map(({ number, title, plate, href }) => (
            <li key={number} value={number}>
              <PanelAwareLink href={href} data-plate-key={plate}>
                <span className="number">{number}</span>
                <span>
                  <Title>{title}</Title>
                </span>
              </PanelAwareLink>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function HeroView({ data: { headingOverride, taglineOverride, buttons }, references: { site, ownServer, wikiEntries, openPages } }: BlockViewProps<"hero">) {
  if (!site) return null;
  const open = new Set(openPages.map(({ slug }) => slug));
  const signs = (buttons?.length ? buttons : DEFAULT_HERO_SIGNS).filter(({ href }) => !leadsNowhere(href, open));
  return (
    <HeroFrame
      name={headingOverride || site.heroName}
      tagline={<Words>{taglineOverride || site.heroTagline}</Words>}
      address={site.serverIp}
      ownServer={ownServer}
      entries={wikiEntries}
      signs={signs.map(({ label, href, tone }, index) => (
        <li key={index}>
          <PanelAwareLink href={href} className={heroSignClass(tone)}>
            <span className="board">
              <span>
                <Words>{label}</Words>
              </span>
            </span>
          </PanelAwareLink>
        </li>
      ))}
    />
  );
}
