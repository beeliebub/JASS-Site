import type { ReactNode } from "react";
import type { BlockViewProps } from "@/components/blocks/types";
import { ReadingPlace } from "@/components/blocks/views/reading-place";
import { HeadingList } from "@/components/blocks/views/toc-view";
import { renderMarkdown } from "@/components/markdown";
import type { WikiHeading } from "@/lib/wiki-headings";

/**
 * An article: its contents on the left, the text in the middle, the facts on
 * the right. In the order they are read on a phone, where they stand below
 * each other and the contents are folded up.
 */
export function ArticleFrame({ headings = [], facts, children }: { headings?: readonly WikiHeading[]; facts?: ReactNode; children: ReactNode }) {
  // One heading is no choice.
  const contents = headings.length > 1 && <HeadingList headings={headings} />;
  return (
    <div className="article">
      <div className="wrap">
        {facts && <div className="article__side">{facts}</div>}
        {contents && (
          <div className="article__contents">
            <nav aria-label="Contents" className="toc">
              <h2>Contents</h2>
              {contents}
            </nav>
            <nav aria-label="Contents" className="article__fold folds tone-neutral">
              <details className="fold">
                <summary className="fold__question">Contents</summary>
                <div className="fold__answer toc">{contents}</div>
              </details>
            </nav>
            <ReadingPlace />
          </div>
        )}
        <div className="article__text">{children}</div>
      </div>
    </div>
  );
}

type WikiArticleViewProps = BlockViewProps<"wikiArticle"> & {
  /** Blocks of their own that belong to this article: the facts, and what stands above and below its text. */
  facts?: ReactNode;
  before?: ReactNode;
  after?: ReactNode;
};

export function WikiArticleView({ id, data: { markdown, showToc }, references: { openPages, titleBlock }, facts, before, after }: WikiArticleViewProps) {
  const { content, headings } = renderMarkdown(markdown, { pages: openPages, titled: titleBlock !== id });
  return (
    <ArticleFrame headings={showToc ? headings : []} facts={facts}>
      {before}
      {content}
      {after}
    </ArticleFrame>
  );
}
