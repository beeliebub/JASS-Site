import type { BlockType } from "@/lib/block-types";

/** Default `data` for a freshly-added block of `type`, sent as the POST body. */
export const defaultBlockData: Record<BlockType, unknown> = {
  hero: { headingOverride: null, taglineOverride: null, buttons: null },
  ruleList: {},
  featureGrid: {},
  postList: { limit: null },
  postDisplay: { tagIds: null, heading: null, description: null, limit: 3 },
  pageHeader: { heading: "New section" },
  callout: { variant: "info", body: "Add a message here." },
  linkGrid: { links: [] },
  richText: { markdown: "" },
  image: { src: "", alt: "" },
  ctaBanner: { heading: "Call to action", buttonLabel: "Learn more", buttonHref: "/" },
  // Not empty: `blockDataSchemas.code` would refuse the new block.
  code: { code: "// Add code here", language: "", caption: "" },
  accordion: { items: [] },
  table: { caption: "", headers: ["Column 1", "Column 2"], rows: [["", ""]] },
  toc: { heading: "", items: [] },
  serverStatus: { servers: [] },
  wikiIndex: { heading: "", prefix: null },
  infobox: { title: "Infobox", rows: [] },
  wikiArticle: { markdown: "", showToc: false },
};
