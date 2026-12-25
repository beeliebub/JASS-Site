import { Fragment } from "react";
import Link from "next/link";
import { pagePath } from "@/lib/routes";

export type LinkedPage = { slug: string; title: string };

const MOST = 8;

/** "Home, Rules and News", each with a way there. */
export function PageLinks({ pages }: { pages: LinkedPage[] }) {
  const shown = pages.length > MOST ? pages.slice(0, MOST - 1) : pages;
  const left = pages.length - shown.length;
  return (
    <>
      {shown.map(({ slug, title }, index) => (
        <Fragment key={slug}>
          {index > 0 && (index === pages.length - 1 ? " and " : ", ")}
          <Link href={pagePath(slug)} className="link">
            {title}
          </Link>
        </Fragment>
      ))}
      {left > 0 && ` and ${left} more`}
    </>
  );
}

/** Where something in a list is used. On a touch screen its lines are far enough apart for a finger. */
export function UsedOn({ pages }: { pages: LinkedPage[] }) {
  if (pages.length === 0) return <span>Not on any page</span>;
  return (
    <span className="pointer-coarse:w-full pointer-coarse:leading-11 pointer-coarse:[&_a]:py-3">
      On <PageLinks pages={pages} />
    </span>
  );
}
