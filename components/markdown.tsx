import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { CodeText } from "@/components/blocks/views/code-view";
import { TableFrame } from "@/components/blocks/views/table-view";
import { belowTitle, figures, headingIds, keys, tableCells, textOf, typesetting } from "@/components/markdown-tree";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Picture } from "@/components/ui/picture";
import type { WikiHeading } from "@/lib/wiki-headings";
import { rewriteWikiLinks, type WikiPageReference } from "@/lib/wiki-links";

type Options = {
  /** The pages a `[[wiki/link]]` may lead to. */
  pages?: readonly WikiPageReference[];
  /** For editors: marks links to pages that don't exist or are hidden. Visitors read the plain words. */
  showMissingLinks?: boolean;
  /** Set where the title of the page stands above the text already, so that the text can't bring a second one. */
  titled?: boolean;
};

// Ids can only come from footnotes and `headingIds`, because raw HTML is dropped. Renaming them here, as the
// default does, would cut the links between a footnote and its text.
const SAFE = { ...defaultSchema, clobber: [] };

/**
 * The one way Markdown from the database becomes HTML. `rehype-sanitize` drops
 * raw HTML and unsafe addresses, so every caller gets the same protection
 * without having to remember it.
 *
 * ReactMarkdown is a plain function without hooks. Calling it instead of
 * rendering it runs the whole pipeline at once, so `headings` is complete
 * before a contents list is drawn above the text. Visitors get finished HTML
 * from the server; the preview in the editor uses the same function.
 */
export function renderMarkdown(markdown: string, { pages = [], showMissingLinks = false, titled = false }: Options = {}): { content: ReactNode; headings: WikiHeading[] } {
  const headings: WikiHeading[] = [];
  const content = ReactMarkdown({
    children: rewriteWikiLinks(markdown, pages),
    remarkPlugins: [remarkGfm],
    // An arrow that no phone turns into an emoji.
    remarkRehypeOptions: { footnoteBackContent: "↑" },
    rehypePlugins: [keys, [rehypeSanitize, SAFE], ...(titled ? [belowTitle] : []), headingIds(headings), tableCells, figures, typesetting],
    components: {
      a: ({ node, href = "", children, ...rest }) => {
        if (href === "#wiki-missing") {
          return showMissingLinks ? <span title="This page doesn't exist or is hidden." className="text-danger underline decoration-dotted">{children}</span> : <span>{children}</span>;
        }
        // An article can hold dozens of links; fetching all of them ahead of time would cost a phone more than it saves.
        if (href.startsWith("/")) return <PanelAwareLink href={href} prefetch={false}>{children}</PanelAwareLink>;
        // On paper the address stands behind a link, unless the link shows it itself (app/styles/article.css).
        return <a href={href} {...rest} className={node && textOf(node) === href ? "address" : undefined}>{children}</a>;
      },
      img: ({ src, alt = "", title }) => (typeof src === "string" ? <Picture src={src} alt={alt} title={title} sizes="(width < 48rem) 100vw, (width < 80rem) 66vw, 843px" /> : null),
      input: ({ checked }) => (
        <span className={`task ${checked ? "task--done" : ""}`}>
          <span className="sr-only">{checked ? "Done: " : "To do: "}</span>
        </span>
      ),
      pre: ({ node }) => <CodeText>{node ? textOf(node).replace(/\n$/, "") : ""}</CodeText>,
      table: ({ children }) => <TableFrame>{children}</TableFrame>,
    },
  });
  return { content: <div className="prose">{content}</div>, headings };
}

export function Markdown({ children, ...options }: Options & { children: string }) {
  return renderMarkdown(children, options).content;
}
