import type { ReactNode } from "react";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Words } from "@/components/words";
import { splitCode } from "@/lib/markdown-code";

/**
 * Formatting for short text fields (card and callout texts, table cells,
 * infobox values, answers): `code`, **bold**, *italic* and [label](/path).
 *
 * Deliberately not Markdown: there are no blocks and no HTML, and the result
 * is plain React elements, so nothing in the text can become markup.
 */
export function InlineText({ children }: { children: string }): ReactNode {
  return splitCode(children, /`+/g).map((part, index) => {
    if (!part.code) return formatInline(part.text, index);
    const signs = /^`+/.exec(part.text)![0].length;
    return (
      <code key={index}>{part.text.slice(signs, -signs)}</code>
    );
  });
}

// Every part stops at the next sign of its own kind, so that no text, however
// odd, is searched more than once.
const FORMATTED =
  /\*\*([^\s*](?:[^*]*[^\s*])?)\*\*|(?<![\w*])\*([^\s*](?:[^*]*[^\s*])?)\*(?![\w*])|\[([^[\]]+)\]\(((?:https?:\/\/|\/(?![/\\]))[^\s()]{0,2000})\)/g;

function formatInline(text: string, part: number): ReactNode[] {
  const nodes: ReactNode[] = [];
  const key = (place: number) => `${part}-${place}`;
  let end = 0;
  for (const match of text.matchAll(FORMATTED)) {
    const [source, bold, italic, label, href] = match;
    if (match.index > end) nodes.push(<Words key={`${key(match.index)}-before`}>{text.slice(end, match.index)}</Words>);
    end = match.index + source.length;

    if (bold !== undefined) nodes.push(<strong key={key(match.index)}><Words>{bold}</Words></strong>);
    else if (italic !== undefined) nodes.push(<em key={key(match.index)}><Words>{italic}</Words></em>);
    else nodes.push(<PanelAwareLink key={key(match.index)} href={href} className="link"><Words>{label}</Words></PanelAwareLink>);
  }
  if (end < text.length) nodes.push(<Words key={`${part}-end`}>{text.slice(end)}</Words>);
  return nodes;
}
