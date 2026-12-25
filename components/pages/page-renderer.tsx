import type { Block, Page } from "@/app/generated/prisma/client";
import { BlockView } from "@/components/blocks/block-view";
import type { BlockDefinitionWithFields } from "@/components/blocks/custom-fields/types";
import type { BlockData, ClientBlock, ReferenceData } from "@/components/blocks/types";
import { PageHeaderFrame } from "@/components/blocks/views/page-header-view";
import { WikiArticleView } from "@/components/blocks/views/wiki-article-view";
import { articleGroups } from "@/components/pages/article-groups";
import { ArticleNeighbors } from "@/components/pages/article-neighbors";
import { EditablePage } from "@/components/pages/editable-page";
import { postSnapshot } from "@/lib/audit-log";
import { builtInBlockData, customBlockData } from "@/lib/block-data";
import { safeJsonParse } from "@/lib/block-field-defaults";
import { isBlockType } from "@/lib/block-types";
import {
  getBlockDefinitions,
  getCoverTones,
  getFeaturesByBlockIds,
  getPagesBySlugPrefixes,
  getPostsByBlockIds,
  getPostsByTagIds,
  getPublishedPageReferences,
  getRuleSectionsByBlockIds,
  getSiteContent,
  getWikiEntries,
} from "@/lib/content";
import { configuredServer, lastKnownStatus } from "@/lib/mc-status";
import { renderCustomHtml } from "@/lib/render-custom-html";
import { revisionOf } from "@/lib/revision";
import { pageSlugOf } from "@/lib/routes";
import { viewerIsAdmin } from "@/lib/session";
import type { BlockType } from "@/lib/block-types";
import type { BlockFieldType } from "@/lib/validation/block-definitions";
import { neighborsOf, wikiEntriesFrom } from "@/lib/wiki-entries";
import { extractWikiHeadings } from "@/lib/wiki-headings";
import type { WikiPageReference } from "@/lib/wiki-links";

export type PageWithBlocks = Page & { blocks: Block[] };

function groupBy<Row>(rows: Row[], keyOf: (row: Row) => string): Record<string, Row[]> {
  const groups: Record<string, Row[]> = {};
  for (const row of rows) (groups[keyOf(row)] ??= []).push(row);
  return groups;
}

/** Whether a block shows the main heading of the page it is on. */
function bringsTitle({ type, data, renderedHtml }: ClientBlock): boolean {
  if (type === "hero" || type === "pageHeader") return true;
  if (type === "wikiArticle" || type === "richText") return extractWikiHeadings((data as { markdown: string }).markdown).some(({ level }) => level === 1);
  return /<h1[\s>]/i.test(renderedHtml ?? "");
}

/**
 * The blocks of a page. Everything they show from other tables is fetched here,
 * with one query for all blocks of a type.
 *
 * Visitors get finished HTML. The blocks' data itself is sent along only for
 * people who can edit it. The page's own theme isn't applied here, because it
 * also covers the header and footer (see components/pages/site-chrome.tsx).
 */
export async function PageRenderer({ page, above = [] }: { page: PageWithBlocks; above?: WikiPageReference[] }) {
  // Blocks of a type that no longer exists are left out instead of breaking the page.
  const builtIn = page.blocks.flatMap(({ id, type, data }) => (isBlockType(type) ? [{ id, type, revision: revisionOf(data), data: builtInBlockData(type, data) }] : []));
  const ofType = <Type extends BlockType>(type: Type) => builtIn.flatMap((block) => (block.type === type ? [{ id: block.id, data: block.data as BlockData<Type> }] : []));
  const idsOf = (type: BlockType) => ofType(type).map(({ id }) => id);
  const has = (...types: BlockType[]) => builtIn.some(({ type }) => types.includes(type));
  const custom = page.blocks.filter((block) => block.type === "custom");

  // These lists show rows of other pages, picked by address or by tag.
  const parent = page.slug.split("/").slice(0, -1).join("/");
  const pageLists = ofType("wikiIndex").map(({ id, data }) => ({ id, prefix: data.prefix ?? parent }));
  const signs = ofType("linkGrid").flatMap(({ data }) => data.links.flatMap(({ href }) => pageSlugOf(href) ?? []));
  const isArticle = page.slug.startsWith("wiki/");
  const newsByTag = ofType("postDisplay").map(({ id, data: { tagIds } }) => ({ id, tagIds }));

  const [editor, sections, features, posts, taggedPosts, definitions, pagesByPrefix, openPages, tones, wikiCards, site] = await Promise.all([
    viewerIsAdmin(),
    getRuleSectionsByBlockIds(idsOf("ruleList")),
    getFeaturesByBlockIds(idsOf("featureGrid")),
    getPostsByBlockIds(idsOf("postList")),
    getPostsByTagIds(newsByTag.some(({ tagIds }) => !tagIds) ? null : [...new Set(newsByTag.flatMap(({ tagIds }) => tagIds ?? []))]),
    getBlockDefinitions([...new Set(custom.flatMap(({ blockDefinitionId }) => blockDefinitionId ?? []))]),
    getPagesBySlugPrefixes(pageLists.map(({ prefix }) => prefix)),
    isArticle || has("richText", "wikiArticle", "featureGrid", "linkGrid", "hero", "ctaBanner") ? getPublishedPageReferences() : [],
    getCoverTones([...new Set(signs)]),
    isArticle || has("hero") ? getWikiEntries() : [],
    has("hero", "serverStatus") ? getSiteContent() : null,
  ]);

  const clientPost = (post: (typeof posts)[number]) => ({ ...post, publishedAt: post.publishedAt.toISOString(), revision: editor ? revisionOf(postSnapshot(post)) : "" });
  const cards = groupBy(features, ({ blockId }) => blockId);
  const firstNumbers: Record<string, number> = {};
  let nextNumber = 1;
  for (const id of idsOf("featureGrid")) {
    firstNumbers[id] = nextNumber;
    nextNumber += cards[id]?.length ?? 0;
  }
  const wikiEntries = wikiEntriesFrom(wikiCards, openPages);
  const definitionById = new Map(definitions.map((definition) => [definition.id, definition]));

  const builtInById = new Map(builtIn.map((block) => [block.id, block]));
  const blocks = page.blocks.flatMap((block): ClientBlock[] => {
    const known = builtInById.get(block.id);
    if (known) return [known];

    const definition = definitionById.get(block.blockDefinitionId ?? "");
    if (!definition) return [];
    const data = customBlockData(definition.fields, block.data);
    return [{ id: block.id, type: "custom", revision: revisionOf(block.data), data, blockDefinitionId: definition.id, renderedHtml: renderCustomHtml(definition, data) }];
  });

  // Usually the header of the page. A text can bring the title itself, as its first heading.
  const titleBlock = (blocks.find(({ type }) => type === "hero" || type === "pageHeader") ?? blocks.find(bringsTitle))?.id;

  const references: ReferenceData = {
    sections: groupBy(sections, ({ blockId }) => blockId),
    features: cards,
    firstNumbers,
    posts: {
      ...groupBy(posts.map(clientPost), ({ blockId }) => blockId),
      ...Object.fromEntries(newsByTag.map(({ id, tagIds }) => [id, taggedPosts.filter(({ tags }) => !tagIds || tags.some((tag) => tagIds.includes(tag.id))).map(clientPost)])),
    },
    pageLists: Object.fromEntries(pageLists.map(({ id, prefix }) => [id, pagesByPrefix[prefix] ?? []])),
    openPages,
    tones,
    wikiEntries: has("hero") ? wikiEntries : [],
    currentPageSlug: page.slug,
    titleBlock,
    pagesAbove: above,
    site,
    ownServer: configuredServer() && { status: lastKnownStatus() },
    definitions: Object.fromEntries(
      definitions.map(({ id, name, layout, renderMode, htmlTemplate, remapThemeColors, fields }): [string, BlockDefinitionWithFields] => [
        id,
        {
          id,
          name,
          layout,
          renderMode: renderMode === "html" ? "html" : "fields",
          htmlTemplate,
          remapThemeColors,
          fields: fields.map((field) => ({ ...field, fieldType: field.fieldType as BlockFieldType, config: safeJsonParse(field.config) })),
        },
      ]),
    ),
  };

  const view = (block: ClientBlock) => <BlockView key={block.id} block={block} references={references} />;
  // Directly in <main>: the header looks at the first of them to take on its color (app/styles/frame.css).
  const views = articleGroups(blocks).map((part) => {
    if ("block" in part) return view(part.block);
    const { article, facts, before, after } = part;
    return <WikiArticleView key={article.id} id={article.id} data={article.data as BlockData<"wikiArticle">} references={references} facts={facts.length > 0 && facts.map(view)} before={before.map(view)} after={after.map(view)} />;
  });

  return (
    <>
      {!titleBlock && <PageHeaderFrame heading={page.title} above={above} />}
      {editor ? (
        <EditablePage pageId={page.id} published={page.published} blocks={blocks} references={references}>
          {views}
        </EditablePage>
      ) : (
        views
      )}
      {isArticle && <ArticleNeighbors label="More in the wiki" {...neighborsOf(page.slug, wikiEntries)} />}
    </>
  );
}
