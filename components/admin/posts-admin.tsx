"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditMode } from "@/components/admin/edit-mode-context";
import { DeleteButton } from "@/components/admin/list-controls";
import { LockedNotice } from "@/components/admin/locked-notice";
import { AdminPage, EmptyNote, Item, ItemList, ITEM_LINK } from "@/components/admin/page-parts";
import { ignoreFailure, useChanges } from "@/components/admin/use-changes";
import { useFocusAfter } from "@/components/admin/use-focus-after";
import { PostDialog, type PostList } from "@/components/news/post-dialog";
import { POST_LOSS } from "@/components/news/post-loss";
import { TagPill } from "@/components/news/tag-pill";
import type { ClientPost } from "@/components/news/types";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Button, buttonClass } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/dialog";
import { callApi } from "@/lib/api-client";
import { pagePath } from "@/lib/routes";

type PostRow = {
  id: string;
  slug: string;
  title: string;
  /** Its day, or from when on visitors see it. */
  day: string;
  tags: { id: string; name: string; color: string }[];
  page: { slug: string; title: string; published: boolean };
};

const ADDRESS = "/admin/posts";
const editId = (post: PostRow | undefined) => (post ? `edit-${post.id}` : null);

/** /admin/posts: every news post, whichever page it stands on. `opened` is the one in the address, whose window is open. */
export function PostsAdmin({ posts: stored, lists, opened }: { posts: PostRow[]; lists: PostList[]; opened: ClientPost | null }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [posts, change] = useChanges(stored);
  const { editingEnabled } = useEditMode();
  const focusAfter = useFocusAfter(posts);
  const [writing, setWriting] = useState(false);

  async function remove(post: PostRow, index: number) {
    if (!(await confirm({ title: `Delete the post “${post.title}”?`, text: POST_LOSS, action: "Delete", danger: true }))) return;
    focusAfter(editId(posts[index + 1] ?? posts[index - 1]));
    ignoreFailure(
      change(
        (list) => list.filter(({ id }) => id !== post.id),
        () => callApi(`/api/posts/${post.id}`, { method: "DELETE" }),
        "Deleted",
      ),
    );
  }

  return (
    <AdminPage
      title="News posts"
      intro="Every post of the site, newest first."
      action={
        lists.length > 0 && (
          <Button variant="primary" disabled={!editingEnabled} onClick={() => setWriting(true)}>
            Write a post
          </Button>
        )
      }
    >
      <LockedNotice />
      {posts.length === 0 ? (
        <EmptyNote>{lists.length > 0 ? "There are no posts yet." : "Posts need a page to stand on. Open one, switch on “Edit”, press “Add block” and choose “News posts”."}</EmptyNote>
      ) : (
        <ItemList label="News posts" compact>
          {posts.map((post, index) => (
            <Item
              key={post.id}
              title={
                <Link href={`/news/${post.slug}`} prefetch={false} className={ITEM_LINK}>
                  {post.title}
                </Link>
              }
              details={
                <>
                  {/* As wide as the longest day, so that the tags of all posts begin in one column. */}
                  <span className="lg:min-w-36">{post.day}</span>
                  {post.tags.map((tag) => (
                    <TagPill key={tag.id} tag={tag} />
                  ))}
                  {!post.page.published && <span className="font-semibold text-foreground">Its page is hidden, so visitors don’t see it</span>}
                  {lists.length > 1 && (
                    <span>
                      On{" "}
                      <PanelAwareLink href={pagePath(post.page.slug)} className={ITEM_LINK}>
                        {post.page.title}
                      </PanelAwareLink>
                    </span>
                  )}
                </>
              }
              actions={
                <>
                  {editingEnabled ? (
                    <Link id={editId(post) ?? undefined} href={`${ADDRESS}?edit=${post.id}`} scroll={false} prefetch={false} className={buttonClass("secondary", "sm")} aria-label={`Edit “${post.title}”`}>
                      Edit
                    </Link>
                  ) : (
                    <Button size="sm" disabled>
                      Edit
                    </Button>
                  )}
                  <DeleteButton label={`Delete “${post.title}”`} disabled={!editingEnabled} onClick={() => void remove(post, index)} />
                </>
              }
            />
          ))}
        </ItemList>
      )}
      {writing && <PostDialog lists={lists} onClose={() => setWriting(false)} />}
      {opened && <PostDialog key={opened.id} lists={lists} post={opened} onClose={() => router.replace(ADDRESS, { scroll: false })} />}
    </AdminPage>
  );
}
