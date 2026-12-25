"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { flushSync } from "react-dom";
import { bodyOf, draftOf, type Draft } from "@/components/admin/own-blocks/draft";
import { FieldList } from "@/components/admin/own-blocks/field-list";
import { HtmlEditor } from "@/components/admin/own-blocks/html-editor";
import { KINDS, LOOKS, NEEDS } from "@/components/admin/own-blocks/kinds";
import { htmlProblems, PLACES, problemsOf, type Problem } from "@/components/admin/own-blocks/problems";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminPage, AdminSection, EmptyNote } from "@/components/admin/page-parts";
import { PageLinks, type LinkedPage } from "@/components/admin/page-links";
import { RadioField } from "@/components/admin/radio-field";
import { SaveEditor, useSaveEditor } from "@/components/admin/save-editor";
import { useSettled } from "@/components/admin/use-settled";
import { CheckField, TextField } from "@/components/ui/field";
import { callApi } from "@/lib/api-client";
import { namesIn } from "@/lib/custom-html-template";
import type { OwnBlock } from "@/lib/own-blocks";

const LIST = "/admin/block-types";

/** Only in the browser: the frame has to tell when it is ready, and a page that comes finished from the server says so too early. */
const BlockPreview = dynamic(() => import("@/components/admin/own-blocks/block-preview").then((module) => module.BlockPreview), { ssr: false });

/** Opens what is closed on the way to a problem, and puts the cursor there. */
function focusAt(place: string) {
  const element = document.getElementById(place);
  const control = element?.matches("button") ? element : (element?.querySelector<HTMLElement>("[aria-invalid=true]") ?? element?.querySelector<HTMLElement>("input, textarea, select, button"));
  control?.focus();
}

/** Where a block of one's own is designed. Nothing is stored before "Save". */
export function OwnBlockEditor({ block, pages }: { block?: OwnBlock; pages: LinkedPage[] }) {
  const [first] = useState(() => draftOf(block));
  const [draft, setDraft] = useState(first);
  const [opened, setOpened] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  // Checking and drawing wait for a pause in typing, or a half-written placeholder would raise an alarm.
  const settled = useSettled(draft, 400);
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));

  const body = bodyOf(draft);
  const unsaved = JSON.stringify(body) !== JSON.stringify(bodyOf(first));
  const { save, saving, failure } = useSaveEditor({ list: LIST, unsaved });
  const problems = tried ? problemsOf(settled) : [];

  const ownHtml = draft.look === "html";
  const missing = NEEDS[draft.look];
  const settledBody = bodyOf(settled);
  const named = settledBody.fields.filter(({ label }) => label);
  const empty = settled.look === "html" ? !settledBody.htmlTemplate : named.length === 0;

  function trySave() {
    if (problemsOf(draft).length > 0) return setTried(true);
    void save(body.name, async () => {
      if (!block) return callApi<{ id: string }>("/api/block-definitions", { method: "POST", body });
      if (unsaved) await callApi(`/api/block-definitions/${block.id}`, { method: "PUT", body: { ...body, basedOn: block.revision } });
      return block;
    });
  }

  function goTo({ at, open }: Problem) {
    flushSync(() => setOpened(open));
    focusAt(at);
  }

  return (
    <AdminPage
      title={block ? `Edit “${block.name}”` : "New own block"}
      intro={
        <Link href={LIST} className="link">
          All own blocks
        </Link>
      }
    >
      <LockedNotice />
      <div className="contents" inert={saving}>
        <AdminSection title="The block">
          <div className="grid max-w-xl gap-5">
            <div id={PLACES.name}>
              <TextField
                label="Name"
                value={draft.name}
                onChange={(event) => change({ name: event.target.value })}
                maxLength={200}
                autoComplete="off"
                error={problems.find(({ at }) => at === PLACES.name)?.text}
                hint="How you find it when you add a block to a page."
              />
            </div>
            <TextField label="What it is for" value={draft.description} onChange={(event) => change({ description: event.target.value })} maxLength={1000} autoComplete="off" hint="Stands below the name. It can stay empty." />
          </div>
        </AdminSection>

        <AdminSection title="Fields" text="What somebody fills in on the page. The same block can say something else everywhere it stands.">
          <FieldList
            fields={draft.fields}
            onChange={(fields) => change({ fields })}
            opened={opened}
            onOpen={setOpened}
            facts={{ ownHtml, used: namesIn(draft.html), pageCount: pages.length, problems }}
          />
        </AdminSection>

        <AdminSection title="Look" text="A ready-made one, or your own.">
          <div className="flex flex-col gap-4">
            <RadioField label="How the fields stand on the page" value={draft.look} choices={LOOKS} onChange={(look) => change({ look })} />
            {missing && draft.fields.length > 0 && !draft.fields.some(({ kind }) => kind === missing) && (
              <p className="field__note">
                For this look the block needs a field of the kind “{KINDS[missing].name}”.
              </p>
            )}
            {ownHtml && (
              <CheckField
                label="Fit my colors to the theme"
                hint="In a style attribute, color, background and border-color turn into the nearest color of the theme, if they are written like #ffffff or picked in a field. So the block also fits a dark theme. All other colors stay as they are."
                checked={draft.fitColors}
                onChange={(event) => change({ fitColors: event.target.checked })}
              />
            )}
          </div>
        </AdminSection>

        {ownHtml && (
          <AdminSection wide title="Your HTML">
            <div id={PLACES.html}>
              <HtmlEditor html={draft.html} onChange={(html) => change({ html })} fields={named} problems={settled.html.trim() ? htmlProblems(settled) : []} checked={settled.html} />
            </div>
          </AdminSection>
        )}

        <AdminSection wide title="Preview" text="With something in every field, in the theme you are using right now.">
          {empty ? <EmptyNote>As soon as there is something to show, you see it here.</EmptyNote> : <BlockPreview body={{ ...settledBody, fields: named }} />}
        </AdminSection>
      </div>

      <SaveEditor list={LIST} entry={block} saving={saving} failure={failure} onSave={trySave} problems={problems.map((problem) => ({ text: problem.text, goThere: () => goTo(problem) }))}>
        {pages.length > 0 ? (
          <p>
            Saving changes {pages.length === 1 ? "this page" : "these pages"} at once: <PageLinks pages={pages} />.
          </p>
        ) : (
          <p>{block ? "The block is not on any page yet, so visitors see no difference." : "After saving you can put it on a page: open the page, switch on “Edit” and press “Add block”."}</p>
        )}
      </SaveEditor>
    </AdminPage>
  );
}
