"use client";

import { useState } from "react";
import { BlockView } from "@/components/blocks/block-view";
import type { ReferenceData } from "@/components/blocks/types";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { BLOCK_TYPE_INFO, type BlockType } from "@/lib/block-types";
import { pageSlugOf } from "@/lib/routes";
import { parseBlockData } from "@/lib/validation/blocks";

/** The blocks that show nothing but their own data. All others need rows a history entry doesn't carry. */
const PREVIEWABLE: ReadonlySet<string> = new Set<BlockType>(["pageHeader", "wikiArticle", "richText", "callout", "infobox", "linkGrid", "image", "ctaBanner", "code", "accordion", "table", "toc"]);

const isPreviewable = (type: string | undefined): type is BlockType => type !== undefined && PREVIEWABLE.has(type);

/** What the window needs to show an entry of the history, or null for those it can't show. */
export function previewOf(entry: { entityType: string; before: string | null; after: string | null }): AuditPreviewPayload | null {
  if (entry.entityType !== "Block") return null;
  try {
    const [before, after] = [entry.before, entry.after].map((json) => (json === null ? null : (JSON.parse(json) as { type?: string; data: unknown })));
    const type = after?.type ?? before?.type;
    return isPreviewable(type) ? { type, before: before?.data ?? null, after: after?.data ?? null } : null;
  } catch {
    return null;
  }
}

export type AuditPreviewPayload = {
  type: BlockType;
  /** The block's data on each side, or null where there was no block. */
  before: unknown;
  after: unknown;
};

const NO_REFERENCES: ReferenceData = { sections: {}, features: {}, posts: {}, pageLists: {}, definitions: {}, openPages: [], tones: {}, firstNumbers: {}, wikiEntries: [], pagesAbove: [], currentPageSlug: "", site: null, ownServer: null };

/** The pages a block leads to. They all count as open: which of them were at that time is no longer known, and links to closed ones are left out. */
function linkedPages(data: unknown): ReferenceData["openPages"] {
  const pages: ReferenceData["openPages"] = [];
  JSON.stringify(data, (_name, value: unknown) => {
    const slug = typeof value === "string" ? pageSlugOf(value) : null;
    if (slug) pages.push({ slug, title: slug });
    return value;
  });
  return pages;
}

/** A block as visitors saw it before or after a change. */
export function AuditPreviewModal({ payload: { type, before, after }, onClose }: { payload: AuditPreviewPayload; onClose: () => void }) {
  const [side, setSide] = useState<"before" | "after">(after === null ? "before" : "after");
  // An old entry may hold data from before the format of its block changed.
  const parsed = parseBlockData(type, side === "before" ? before : after);
  const references = { ...NO_REFERENCES, openPages: parsed.success ? linkedPages(parsed.data) : [] };

  return (
    <Dialog wide title={BLOCK_TYPE_INFO[type].label} onClose={onClose}>
      {before !== null && after !== null && (
        <div className="pick">
          <button type="button" aria-pressed={side === "before"} onClick={() => setSide("before")}>
            Before
          </button>
          <button type="button" aria-pressed={side === "after"} onClick={() => setSide("after")}>
            After
          </button>
        </div>
      )}
      <div className="border-2 border-line">
        {parsed.success ? (
          <BlockView block={{ id: "preview", type, revision: "", data: parsed.data }} references={references} />
        ) : (
          <p className="p-4 text-muted">This is from an older version of the site and can’t be shown anymore. The details in the list still say what was in it.</p>
        )}
      </div>
      <div className="dialog__actions">
        <Button onClick={onClose}>Close</Button>
      </div>
    </Dialog>
  );
}
