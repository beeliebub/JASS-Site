import type { ReactNode } from "react";
import Link from "next/link";
import { TagPill } from "@/components/news/tag-pill";
import type { ClientPost } from "@/components/news/types";
import { Title, Words } from "@/components/words";
import { formatDay } from "@/lib/format-date";

type NewsPostItemProps = {
  post: ClientPost;
  /** A level below the heading of the list, or the first one below the title of the page. */
  heading?: "h2" | "h3";
  controls?: ReactNode;
};

/** A post in a list of news, inside its `li.dispatch`: the day and the tags at the trail, title and short text beside it. */
export function NewsPostItem({ post: { slug, title, excerpt, publishedAt, tags }, heading: Heading = "h2", controls }: NewsPostItemProps) {
  return (
    <>
      <div className="dispatch__when">
        <time dateTime={publishedAt.slice(0, 10)}>{formatDay(new Date(publishedAt))}</time>
        {tags.length > 0 && (
          <p className="tags">
            {tags.map((tag) => (
              <TagPill key={tag.id} tag={tag} />
            ))}
          </p>
        )}
      </div>
      <div className="dispatch__body">
        <Heading>
          <Link href={`/news/${slug}`} prefetch={false}>
            <Title>{title}</Title>
          </Link>
        </Heading>
        <p>
          <Words>{excerpt}</Words>
        </p>
        {controls}
      </div>
    </>
  );
}
