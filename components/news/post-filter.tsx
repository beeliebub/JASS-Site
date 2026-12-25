"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";

type FilteredPost = { id: string; tagIds: string[]; node: ReactNode };

/**
 * The news, narrowed by tag. The posts arrive as finished nodes, so only the
 * buttons cost script. The chosen tag stands in the address (`?tag=Update`):
 * it is still chosen after a look at a post, and the list can be shared.
 */
export function PostFilter({ tags, items }: { tags: { id: string; name: string; label: ReactNode }[]; items: FilteredPost[] }) {
  const wanted = useSearchParams().get("tag");
  const chosen = tags.find(({ name }) => name === wanted);
  const shown = chosen ? items.filter(({ tagIds }) => tagIds.includes(chosen.id)) : items;

  function choose(name?: string) {
    const address = new URL(location.href);
    if (name) address.searchParams.set("tag", name);
    else address.searchParams.delete("tag");
    history.replaceState(null, "", address);
  }

  return (
    <>
      {tags.length > 1 && (
        <div className="dispatch-filter">
          <div role="group" aria-label="Filter by tag" className="pick">
            {[undefined, ...tags].map((tag) => (
              <button key={tag?.id ?? "all"} type="button" aria-pressed={tag === chosen} onClick={() => choose(tag?.name)}>
                {tag?.label ?? "All"}
              </button>
            ))}
          </div>
          <p role="status">{chosen ? `${shown.length} of ${items.length} posts` : `${items.length} posts`}</p>
        </div>
      )}
      <ol className="dispatches">
        {shown.map(({ id, node }) => (
          <li key={id} className="dispatch">
            {node}
          </li>
        ))}
      </ol>
    </>
  );
}
