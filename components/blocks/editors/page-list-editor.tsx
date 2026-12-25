"use client";

import { EditableText } from "@/components/admin/editable-text";
import { SettingsBar } from "@/components/admin/settings";
import type { BlockEditorProps } from "@/components/blocks/types";
import { PageList, PageListFrame } from "@/components/blocks/views/page-list-view";

export function PageListEditor({ id, data: { heading = "", prefix }, references: { pageLists, currentPageSlug }, onSaveData }: BlockEditorProps<"wikiIndex">) {
  return (
    <>
      <SettingsBar typed>
        <p className="flex min-w-0 flex-wrap items-baseline gap-2.5 wrap-anywhere">
          <span className="text-muted">Lists the published pages below: /</span>
          <EditableText
            wraps
            value={prefix ?? ""}
            onSave={(next) => onSaveData((current) => ({ ...current, prefix: next.replace(/^\/+|\/+$/g, "") || null }))}
            label="address whose pages are listed"
            allowEmpty
            placeholder="the same address as this page"
          />
        </p>
      </SettingsBar>
      <PageListFrame
        label={heading || "Related pages"}
        heading={<EditableText wraps value={heading} onSave={(next) => onSaveData((current) => ({ ...current, heading: next }))} label="heading of the list" allowEmpty placeholder="Heading (optional)" />}
      >
        <PageList pages={pageLists[id] ?? []} currentSlug={currentPageSlug} />
      </PageListFrame>
    </>
  );
}
