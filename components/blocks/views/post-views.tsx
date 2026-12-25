import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockData, BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { NewsPostItem } from "@/components/news/news-post-item";
import { PostFilter } from "@/components/news/post-filter";
import type { ClientPost } from "@/components/news/types";
import { Plate } from "@/components/plates/plate";
import { Title, Words } from "@/components/words";
import type { PlateName } from "@/lib/plates/names";

/** The posts of this block, newest first (they arrive that way), with the tags to narrow them by. */
export function PostListView({ id, data: { limit }, references: { posts } }: BlockViewProps<"postList">) {
  const all = posts[id] ?? [];
  if (all.length === 0) return <EmptyMailbox />;

  const shown = limit ? all.slice(0, limit) : all;
  // In the order of the news, so the tags in use at the moment come first.
  const tags = [...new Map(shown.flatMap((post) => post.tags).map(({ id, name }) => [id, { id, name, label: <Words>{name}</Words> }])).values()];
  return (
    <Section wide>
      <PostFilter tags={tags} items={shown.map((post) => ({ id: post.id, tagIds: post.tags.map((tag) => tag.id), node: <NewsPostItem post={post} /> }))} />
    </Section>
  );
}

export function EmptyMailbox() {
  return (
    <Section
      plain
      margin={
        <div className="dispatches-plate">
          <Plate name="emptyMailbox" />
        </div>
      }
    >
      <div className="mailbox">
        <h2>Nothing in the box yet</h2>
        <p>When something changes on the server, it gets posted here.</p>
      </div>
    </Section>
  );
}

export function PostDisplayFrame({ heading, description, plate, children }: { heading?: ReactNode; description?: ReactNode; plate?: PlateName; children: ReactNode }) {
  const margin = (heading || description || plate) && (
    <>
      {heading && <h2>{heading}</h2>}
      {description && <p>{description}</p>}
      {plate && (
        <div className="dispatches-plate">
          <Plate name={plate} />
        </div>
      )}
    </>
  );
  return (
    <Section margin={margin} plain={!heading}>
      {children}
    </Section>
  );
}

export function PostDisplayList({ data: { heading, limit, tagIds }, posts }: { data: BlockData<"postDisplay">; posts: ClientPost[] }) {
  return (
    <ol className="dispatches dispatches--short">
      {(limit ? posts.slice(0, limit) : posts).map((post) => (
        <li key={post.id} className="dispatch">
          {/* The tags this block was built from would only repeat on every post, so they are left out. */}
          <NewsPostItem post={{ ...post, tags: post.tags.filter((tag) => !tagIds?.includes(tag.id)) }} heading={heading ? "h3" : "h2"} />
        </li>
      ))}
    </ol>
  );
}

/** Posts of other blocks: all of them, or those with certain tags. Without any there is nothing to announce either. */
export function PostDisplayView({ id, data, references }: BlockViewProps<"postDisplay">) {
  const posts = references.posts[id] ?? [];
  if (posts.length === 0) return null;
  return (
    <PostDisplayFrame plate={data.plate} heading={data.heading && <Title>{data.heading}</Title>} description={data.description && <InlineText>{data.description}</InlineText>}>
      <PostDisplayList data={data} posts={posts} />
    </PostDisplayFrame>
  );
}
