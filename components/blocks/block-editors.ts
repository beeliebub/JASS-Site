import type { ComponentType } from "react";
import { AccordionEditor } from "@/components/blocks/editors/accordion-editor";
import { BannerEditor } from "@/components/blocks/editors/banner-editor";
import { CalloutEditor } from "@/components/blocks/editors/callout-editor";
import { CodeEditor } from "@/components/blocks/editors/code-editor";
import { FeatureGridEditor } from "@/components/blocks/editors/feature-grid-editor";
import { HeroEditor } from "@/components/blocks/editors/hero-editor";
import { ImageEditor } from "@/components/blocks/editors/image-editor";
import { InfoboxEditor } from "@/components/blocks/editors/infobox-editor";
import { LinkGridEditor } from "@/components/blocks/editors/link-grid-editor";
import { PageHeaderEditor } from "@/components/blocks/editors/page-header-editor";
import { PageListEditor } from "@/components/blocks/editors/page-list-editor";
import { PostDisplayEditor } from "@/components/blocks/editors/post-display-editor";
import { PostListEditor } from "@/components/blocks/editors/post-list-editor";
import { RuleListEditor } from "@/components/blocks/editors/rule-list-editor";
import { ServerStatusEditor } from "@/components/blocks/editors/server-status-editor";
import { TableEditor } from "@/components/blocks/editors/table-editor";
import { TextEditor } from "@/components/blocks/editors/text-editor";
import { TocEditor } from "@/components/blocks/editors/toc-editor";
import { WikiArticleEditor } from "@/components/blocks/editors/wiki-article-editor";
import type { BlockEditorProps } from "@/components/blocks/types";
import type { BlockType } from "@/lib/block-types";

/** The editor for each type of block. Loaded only in edit mode; what visitors get is in block-view.tsx. */
export const blockEditors: { [Type in BlockType]: ComponentType<BlockEditorProps<Type>> } = {
  hero: HeroEditor,
  pageHeader: PageHeaderEditor,
  wikiArticle: WikiArticleEditor,
  richText: TextEditor,
  callout: CalloutEditor,
  infobox: InfoboxEditor,
  featureGrid: FeatureGridEditor,
  linkGrid: LinkGridEditor,
  ruleList: RuleListEditor,
  postList: PostListEditor,
  postDisplay: PostDisplayEditor,
  serverStatus: ServerStatusEditor,
  image: ImageEditor,
  ctaBanner: BannerEditor,
  code: CodeEditor,
  accordion: AccordionEditor,
  table: TableEditor,
  toc: TocEditor,
  wikiIndex: PageListEditor,
};
