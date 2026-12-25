import type { z } from "zod";
import type { Feature, Rule, RuleSection } from "@/app/generated/prisma/client";
import type { BlockDefinitionWithFields } from "@/components/blocks/custom-fields/types";
import type { ClientPost } from "@/components/news/types";
import type { BlockType } from "@/lib/block-types";
import type { SiteContent } from "@/lib/content-keys";
import type { McStatus } from "@/lib/mc-status";
import type { PlateName } from "@/lib/plates/names";
import type { Tone } from "@/lib/themes";
import type { blockDataSchemas } from "@/lib/validation/blocks";
import type { WikiPageReference } from "@/lib/wiki-links";

/** What a block of this type stores, as its rule in lib/validation/blocks.ts has it. */
export type BlockData<Type extends BlockType> = z.infer<(typeof blockDataSchemas)[Type]>;

export type SectionWithRules = RuleSection & { rules: Rule[] };

/** A card on the wiki's front page, as other pages refer to it. */
export type WikiEntry = {
  /** Its number there, which is also its number in the big drawing on the home page. */
  number: number;
  title: string;
  plate: PlateName;
  /** The page it opens, or the card itself while that page is hidden or not written yet. */
  href: string;
};

/** What blocks show but do not store in their own `data`. The records are keyed by the id of the block that needs the rows. */
export type ReferenceData = {
  sections: Record<string, SectionWithRules[]>;
  features: Record<string, Feature[]>;
  posts: Record<string, ClientPost[]>;
  /** For the lists of pages below an address. */
  pageLists: Record<string, WikiPageReference[]>;
  /** The block types made by admins, by their own id. */
  definitions: Record<string, BlockDefinitionWithFields>;
  /** Every page visitors can open, to know which links lead somewhere. */
  openPages: WikiPageReference[];
  /** The colors at the top of the pages that signs on this one lead to, by slug. */
  tones: Record<string, Tone>;
  /** The number of the first card in each grid: cards are numbered through all grids of a page. */
  firstNumbers: Record<string, number>;
  /** Only on pages with a welcome area. */
  wikiEntries: WikiEntry[];
  currentPageSlug: string;
  /** The block that brings the title of the page. The headings in all the others stand below it. */
  titleBlock?: string;
  /** The pages above this one, outermost first. */
  pagesAbove: WikiPageReference[];
  /** Only on pages with a welcome area or a list of servers. */
  site: SiteContent | null;
  /** This site's own Minecraft server with its last known state, or null when none is set up. */
  ownServer: { status: McStatus | null } | null;
};

export type ClientBlock = {
  id: string;
  type: BlockType | "custom";
  /** Of the stored data, see lib/revision.ts. */
  revision: string;
  data: unknown;
  blockDefinitionId?: string;
  renderedHtml?: string;
};

export type BlockViewProps<Type extends BlockType> = { id: string; data: BlockData<Type>; references: ReferenceData };

/** Takes the new data, or a function of the newest data for changes that arrive late, such as after an upload.
 * Shows its own message when saving fails; the rejection only tells an open field to stay open. */
export type SaveData<Data> = (next: Data | ((current: Data) => Data), done?: string) => Promise<void>;

export type BlockEditorProps<Type extends BlockType> = BlockViewProps<Type> & { onSaveData: SaveData<BlockData<Type>> };
