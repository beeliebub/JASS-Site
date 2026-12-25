"use client";

import { useEffect, useRef, useState } from "react";
import { AddButton, DeleteButton } from "@/components/admin/list-controls";
import { NumberSetting, SettingsBar } from "@/components/admin/settings";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { Section } from "@/components/blocks/section";
import type { BlockEditorProps } from "@/components/blocks/types";
import { EmptyMailbox } from "@/components/blocks/views/post-views";
import { NewsPostItem } from "@/components/news/news-post-item";
import { PostDialog } from "@/components/news/post-dialog";
import { POST_LOSS } from "@/components/news/post-loss";
import type { ClientPost } from "@/components/news/types";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";
import { formatDay, isOnLaterDay } from "@/lib/format-date";

export function PostListEditor({ id: blockId, data: { limit }, references, onSaveData }: BlockEditorProps<"postList">) {
  const confirm = useConfirm();
  const [posts, change] = useChanges(references.posts[blockId] ?? []);
  /** The post as it is when its window opens. If somebody else changes it in the meantime, the route can tell. */
  const [writing, setWriting] = useState<{ post?: ClientPost } | null>(null);
  // Only looked up again for a new post, so that no other one changes its note while somebody reads it.
  const [now, setNow] = useState(() => new Date());
  const list = useRef<HTMLOListElement>(null);
  const created = useRef<string | null>(null);

  // A new post appears only with the reloaded page, and often below what is on screen.
  useEffect(() => {
    const item = created.current && document.getElementById(`post-${created.current}`);
    if (!item) return;
    created.current = null;
    item.scrollIntoView({ block: "center" });
    item.querySelector("button")?.focus({ preventScroll: true });
  }, [posts]);

  function showCreated(id: string) {
    created.current = id;
    setNow(new Date());
  }

  async function remove({ id, title }: ClientPost, index: number) {
    if (!(await confirm({ title: `Delete the post “${title}”?`, text: POST_LOSS, action: "Delete", danger: true }))) return;
    ignoreFailure(change((shown) => shown.filter((post) => post.id !== id), () => callApi(`/api/posts/${id}`, { method: "DELETE" }), "Deleted"));
    // The pressed button disappears with its post. The keyboard goes on at the next one.
    requestAnimationFrame(() => {
      const left = list.current?.children;
      left?.[Math.min(index, left.length - 1)]?.querySelector("button")?.focus();
    });
  }

  /** Why visitors don't see a post here, if they don't. */
  function noteFor(post: ClientPost, index: number): string | null {
    const publishedAt = new Date(post.publishedAt);
    if (isOnLaterDay(publishedAt, now)) return `Appears on ${formatDay(publishedAt)}`;
    return limit && index >= limit ? `Not on this page, which shows the newest ${limit}` : null;
  }

  return (
    <>
      <SettingsBar>
        <AddButton size="sm" onClick={() => setWriting({})}>
          Write a post
        </AddButton>
        <NumberSetting label="Show the newest" empty="all" min={1} max={200} value={limit} onSave={(next) => onSaveData((current) => ({ ...current, limit: next }))} />
      </SettingsBar>
      {posts.length === 0 ? (
        <EmptyMailbox />
      ) : (
        <Section wide plain>
          <ol ref={list} className="dispatches">
            {posts.map((post, index) => (
              <li key={post.id} id={`post-${post.id}`} className="dispatch">
                <NewsPostItem
                  post={post}
                  controls={
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={() => setWriting({ post })} aria-label={`Edit “${post.title}”`}>
                        Edit
                      </Button>
                      <DeleteButton label={`Delete “${post.title}”`} onClick={() => void remove(post, index)} />
                      {noteFor(post, index) && <span className="text-sm text-muted">{noteFor(post, index)}</span>}
                    </div>
                  }
                />
              </li>
            ))}
          </ol>
        </Section>
      )}
      {writing && <PostDialog lists={[{ blockId, page: "" }]} post={writing.post} onCreated={showCreated} onClose={() => setWriting(null)} />}
    </>
  );
}
