import type { ReactNode } from "react";
import type { BlockData, BlockViewProps, ClientBlock, ReferenceData } from "@/components/blocks/types";
import { AccordionView } from "@/components/blocks/views/accordion-view";
import { BannerView } from "@/components/blocks/views/banner-view";
import { CalloutView } from "@/components/blocks/views/callout-view";
import { CodeView } from "@/components/blocks/views/code-view";
import { CustomBlockView } from "@/components/blocks/views/custom-view";
import { FeatureGridView } from "@/components/blocks/views/feature-grid-view";
import { HeroView } from "@/components/blocks/views/hero-view";
import { ImageView } from "@/components/blocks/views/image-view";
import { InfoboxView } from "@/components/blocks/views/infobox-view";
import { LinkGridView } from "@/components/blocks/views/link-grid-view";
import { PageHeaderView } from "@/components/blocks/views/page-header-view";
import { PageListView } from "@/components/blocks/views/page-list-view";
import { PostDisplayView, PostListView } from "@/components/blocks/views/post-views";
import { RuleListView } from "@/components/blocks/views/rule-list-view";
import { ServerStatusView } from "@/components/blocks/views/server-status-view";
import { TableView } from "@/components/blocks/views/table-view";
import { TextView } from "@/components/blocks/views/text-view";
import { TocView } from "@/components/blocks/views/toc-view";
import { WikiArticleView } from "@/components/blocks/views/wiki-article-view";
import type { BlockType } from "@/lib/block-types";

/**
 * What a visitor sees for each type of block. Everything reachable from here
 * must stay free of hooks and of "use client", except for the few small islands
 * (copy button, server status, tag filter): whatever is imported here is
 * downloaded by every visitor. The editors are in components/blocks/block-editors.ts.
 */
const blockViews: { [Type in BlockType]: (props: BlockViewProps<Type>) => ReactNode } = {
  hero: HeroView,
  pageHeader: PageHeaderView,
  wikiArticle: WikiArticleView,
  richText: TextView,
  callout: CalloutView,
  infobox: InfoboxView,
  featureGrid: FeatureGridView,
  linkGrid: LinkGridView,
  ruleList: RuleListView,
  postList: PostListView,
  postDisplay: PostDisplayView,
  serverStatus: ServerStatusView,
  image: ImageView,
  ctaBanner: BannerView,
  code: CodeView,
  accordion: AccordionView,
  table: TableView,
  toc: TocView,
  wikiIndex: PageListView,
};

function builtInView<Type extends BlockType>(type: Type, props: BlockViewProps<Type>): ReactNode {
  return blockViews[type](props);
}

export function BlockView({ block, references }: { block: ClientBlock; references: ReferenceData }) {
  const { id, type, data } = block;
  // The data was checked against the rule of its own type when the page was read (lib/block-data.ts).
  if (type !== "custom") return builtInView(type, { id, data: data as BlockData<typeof type>, references });

  const definition = references.definitions[block.blockDefinitionId ?? ""];
  return definition && <CustomBlockView definition={definition} data={data as Record<string, unknown>} renderedHtml={block.renderedHtml} />;
}
