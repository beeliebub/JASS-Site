"use client";

import type { FormEvent } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { AdminSection } from "@/components/admin/page-parts";
import { PictureSetting } from "@/components/admin/site-settings/picture-setting";
import { useSetting, useSettingText } from "@/components/admin/site-settings/use-setting";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Picture } from "@/components/ui/picture";
import { formatPageTitle, siteConfig } from "@/lib/site-config";
import type { ResolvedSiteSettings } from "@/lib/site-settings";

/** What stands in the browser's tab: the icon, and the ending that all titles share. */
export function BrowserTab({ settings, examplePage, frontTitle }: { settings: ResolvedSiteSettings; examplePage: string; frontTitle: string }) {
  const { faviconImageId, faviconUrl, pageTitleSuffix } = settings;
  const { editingEnabled } = useEditMode();
  const ending = useSettingText(pageTitleSuffix, 40);
  const { busy, problem, save } = useSetting({ pageTitleSuffix: ending.saved });
  const icon = faviconUrl ? <Picture src={faviconUrl} alt="" width={32} height={32} sizes="32px" className="size-full object-contain" /> : <Picture src="/favicon.ico" alt="" className="size-full" />;
  useLeaveQuestion(ending.unsaved);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ending.problem && (await save({ pageTitleSuffix: ending.value }))) ending.markSaved();
  }

  return (
    <AdminSection title="Browser tab" text="What a browser shows for this site at the top of its window, in bookmarks and in its history.">
      <div className="flex flex-col gap-8">
        <ul aria-label="Examples of tabs" className="flex max-w-xl flex-col gap-2 sm:flex-row">
          {[formatPageTitle(examplePage, ending.value ?? siteConfig.name), frontTitle].map((title) => (
            <li key={title} className="flex min-w-0 flex-1 items-center gap-2 border-2 border-line bg-surface px-3 py-2 text-sm">
              <span className="size-4 shrink-0">{icon}</span>
              <span className="truncate">{title}</span>
            </li>
          ))}
        </ul>

        <PictureSetting setting="faviconImageId" chosen={faviconImageId} name="icon" state={!faviconImageId ? "standard" : faviconUrl ? "own" : "missing"} hint="A square PNG of 180 × 180 pixels works best. It is shown very small, so choose a simple shape.">
          <span className="size-12 shrink-0">{icon}</span>
        </PictureSetting>

        <form onSubmit={(event) => void submit(event)} className="flex max-w-xl flex-col items-start gap-4">
          <div className="w-full">
            <TextField
              label="Text after the dash"
              value={ending.typed}
              onChange={(event) => ending.setTyped(event.target.value)}
              placeholder={siteConfig.name}
              disabled={!editingEnabled}
              error={ending.problem ?? problem}
              hint={`Ends the title of every page and news post. Leave it empty for “${siteConfig.name}”. The front page has its own title, which you can set below.`}
            />
          </div>
          <Button type="submit" variant="primary" disabled={busy || !editingEnabled}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </form>
      </div>
    </AdminSection>
  );
}
