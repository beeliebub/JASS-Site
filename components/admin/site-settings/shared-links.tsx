"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { AdminSection } from "@/components/admin/page-parts";
import { PictureSetting } from "@/components/admin/site-settings/picture-setting";
import { useSetting, useSettingText } from "@/components/admin/site-settings/use-setting";
import { useLeaveQuestion } from "@/components/admin/use-leave-question";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { siteConfig } from "@/lib/site-config";
import type { ResolvedSiteSettings } from "@/lib/site-settings";

type SharedLinksProps = {
  settings: ResolvedSiteSettings;
  /** The picture that links really name (lib/page-metadata.ts). */
  pictureUrl: string;
  /** What the front page is called as long as the field for it is empty. */
  standardTitle: string;
  /** The description that the front page itself has, under Admin > Pages. */
  frontDescription: string | null;
};

/** What other apps show under a link to this site, with the front page as the example. */
export function SharedLinks({ settings, pictureUrl, standardTitle, frontDescription }: SharedLinksProps) {
  const { embedImageId, embedImageUrl, embedTitle, embedDescription } = settings;
  const { editingEnabled } = useEditMode();
  const title = useSettingText(embedTitle, 70);
  const description = useSettingText(embedDescription, 200);
  const { busy, problem, save } = useSetting({ embedTitle: title.saved, embedDescription: description.saved });
  useLeaveQuestion(title.unsaved || description.unsaved);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (title.problem || description.problem) return;
    if (!(await save({ embedTitle: title.value, embedDescription: description.value }))) return;
    title.markSaved();
    description.markSaved();
  }

  return (
    <AdminSection
      title="Links that are shared"
      text={
        <>
          What Discord and other apps show under a link to this site, and what search engines learn about it. A page’s own description, set under{" "}
          <Link href="/admin/pages" className="link">
            Admin &gt; Pages
          </Link>
          , comes first.
        </>
      }
    >
      <div className="flex flex-col gap-8">
        <form onSubmit={(event) => void submit(event)} className="flex max-w-xl flex-col items-start gap-5">
          <div className="flex w-full flex-col gap-5">
            <TextField
              label="Title of the front page"
              value={title.typed}
              onChange={(event) => title.setTyped(event.target.value)}
              placeholder={standardTitle}
              disabled={!editingEnabled}
              error={title.problem}
              hint={`Also the title of its browser tab. Leave it empty for “${standardTitle}”. All other pages use their own title.`}
            />
            <TextAreaField
              label="Description"
              rows={4}
              value={description.typed}
              onChange={(event) => description.setTyped(event.target.value)}
              placeholder={siteConfig.description}
              disabled={!editingEnabled}
              error={description.problem ?? problem}
              hint={`For every page that has none of its own. Leave it empty for the standard text.${frontDescription ? " The front page has its own, so the example below stays as it is." : ""}`}
            />
          </div>
          <Button type="submit" variant="primary" disabled={busy || !editingEnabled}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </form>

        <figure className="max-w-xl">
          <div className="border-2 border-line bg-surface">
            <div className="p-4 wrap-anywhere">
              <p className="text-sm text-muted">{siteConfig.name}</p>
              <p className="font-semibold">{title.value ?? standardTitle}</p>
              <p className="mt-1 text-sm">{frontDescription ?? description.value ?? siteConfig.description}</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- exactly the file that other apps get. */}
            <img src={pictureUrl} alt="The picture on shared links" width={1200} height={630} className="block h-auto w-full" />
          </div>
          <figcaption className="field__note mt-2">
            Example: a link to the front page. Every app arranges this in its own way, and a change can take hours or days to show up there.
          </figcaption>
        </figure>

        <PictureSetting
          setting="embedImageId"
          chosen={embedImageId}
          name="picture"
          state={!embedImageId ? "standard" : embedImageUrl ? "own" : "missing"}
          hint="Shown with the links to all pages. 1200 × 630 pixels work best. A picture of another shape is cropped."
        />
      </div>
    </AdminSection>
  );
}
