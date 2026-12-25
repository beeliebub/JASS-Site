"use client";

import { useState } from "react";
import { MarkdownInput } from "@/components/admin/markdown-input";
import { useSend } from "@/components/admin/use-changes";
import { Markdown } from "@/components/markdown";
import { TagChoice } from "@/components/news/tag-choice";
import type { ClientPost } from "@/components/news/types";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-dialog";
import { addressFromTitle } from "@/lib/address-from-title";
import { ApiError, callApi } from "@/lib/api-client";
import { formatDay } from "@/lib/format-date";
import { MAX_MARKDOWN } from "@/lib/text-limits";

/**
 * The day where the author is, as a date field wants it. East of Greenwich that can be a day which has not begun for
 * the site, which counts in UTC. Visitors would not see the post until then, so it gets the day before.
 */
const today = () => [new Date().toLocaleDateString("en-CA"), new Date().toISOString().slice(0, 10)].sort()[0];

/**
 * A new post that is dated with today has to be there at once and above the others of this day, so the time counts too.
 * West of Greenwich this day can be over for the site. The post then gets its last second, and the minutes since then
 * keep several in their order.
 */
function timeOf(day: string): string {
  if (day !== today()) return day;
  const now = Date.now();
  const end = Date.parse(`${day}T23:59:59Z`);
  return new Date(now < end ? now : end + Math.min(999, Math.floor((now - end) / 60_000))).toISOString();
}

/** A list of posts, by its block and the title of the page it stands on. */
export type PostList = { blockId: string; page: string };

/** The window to write a news post, or to change one. A new one goes into the first of the `lists`, unless another one is chosen. */
export function PostDialog({ lists, post, onClose, onCreated }: { lists: PostList[]; post?: ClientPost; onClose: () => void; onCreated?: (id: string) => void }) {
  const send = useSend();
  const storedDay = post?.publishedAt.slice(0, 10);
  const [title, setTitle] = useState(post?.title ?? "");
  /** Null as long as the address follows the title. */
  const [address, setAddress] = useState(post?.slug ?? null);
  const [tagIds, setTagIds] = useState(post?.tags.map(({ id }) => id) ?? []);
  const [body, setBody] = useState(post?.body ?? "");
  const [replacing, setReplacing] = useState(false);

  async function save(fields: FormData) {
    if (tagIds.length === 0) throw new ApiError("Choose at least one tag.");
    if (body.length > MAX_MARKDOWN) throw new ApiError("The text is too long.");
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    const day = text("day");
    const values = {
      title,
      slug: address ?? addressFromTitle(title),
      excerpt: text("excerpt"),
      author: text("author") || null,
      body: body.trim() ? body : null,
      tagIds,
      // A stored time of day stays as long as the day is the same.
      ...(day === storedDay ? {} : { publishedAt: timeOf(day) }),
    };
    try {
      if (!post) {
        const request = callApi<{ id: string }>("/api/posts", { method: "POST", body: { blockId: text("list") || lists[0].blockId, ...values } });
        const { id } = await send(request, day > today() ? `Saved. It appears on ${formatDay(new Date(day))}.` : "Published. Everybody can see it now.");
        return onCreated?.(id);
      }
      return await send(callApi(`/api/posts/${post.id}`, { method: "PUT", body: { ...values, ...(replacing ? {} : { basedOn: post.revision }) } }));
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "changed_since") throw error;
      setReplacing(true);
      throw new ApiError("Somebody else has changed this post since you opened it. Saving again replaces their version with yours. Both stay in the list of changes.");
    }
  }

  return (
    <FormDialog wide title={post ? "Edit post" : "New post"} action={replacing ? "Replace their version" : post ? "Save" : "Publish"} onClose={onClose} onSave={save}>
      <TextField label="Title" required autoFocus value={title} onChange={(event) => setTitle(event.target.value)} />
      <TextAreaField label="Short text" name="excerpt" required rows={2} defaultValue={post?.excerpt} hint="One or two sentences for the list of news and for search engines." />
      <div className="field">
        <p className="field__label">Text</p>
        <p className="field__note">Optional. Without it the post shows the short text alone.</p>
        <MarkdownInput label="Text of the post" value={body} onChange={setBody} max={MAX_MARKDOWN} preview={(markdown) => <Markdown titled>{markdown}</Markdown>} />
      </div>
      <TagChoice selected={tagIds} onChange={setTagIds} hint="At least one. Visitors use them to find posts." />
      {!post && lists.length > 1 && (
        <SelectField label="Page" name="list" hint="Where the post stands.">
          {lists.map(({ blockId, page }) => (
            <option key={blockId} value={blockId}>
              {page}
            </option>
          ))}
        </SelectField>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Date" name="day" type="date" required defaultValue={storedDay ?? today()} hint="With a date in the future it appears on that day." />
        <TextField label="Author" name="author" defaultValue={post?.author ?? ""} hint="Optional." />
      </div>
      <TextField
        label="Address"
        required
        value={address ?? addressFromTitle(title)}
        onChange={(event) => setAddress(event.target.value)}
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        hint={post ? "Links to the old address stop working when you change it." : "The end of the link: /news/… Small letters, numbers and hyphens."}
      />
    </FormDialog>
  );
}
