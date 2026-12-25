"use client";

import { MarkdownField } from "@/components/admin/markdown-field";
import { SettingsBar, SwitchSetting } from "@/components/admin/settings";
import type { BlockEditorProps } from "@/components/blocks/types";
import { ArticleFrame } from "@/components/blocks/views/wiki-article-view";
import { renderMarkdown } from "@/components/markdown";
import { MAX_MARKDOWN } from "@/lib/text-limits";

export function WikiArticleEditor({ id, data, references: { openPages, titleBlock }, onSaveData }: BlockEditorProps<"wikiArticle">) {
  const render = (markdown: string) => renderMarkdown(markdown, { pages: openPages, titled: titleBlock !== id, showMissingLinks: true });
  return (
    <>
      <SettingsBar>
        <SwitchSetting label="Show the contents beside the text" value={data.showToc ?? false} onSave={(showToc) => onSaveData((current) => ({ ...current, showToc }))} />
      </SettingsBar>
      <ArticleFrame headings={data.showToc ? render(data.markdown).headings : []}>
        <MarkdownField id={id} label="article" value={data.markdown} max={MAX_MARKDOWN} onSave={(markdown) => onSaveData((current) => ({ ...current, markdown }))} preview={(markdown) => render(markdown).content} />
      </ArticleFrame>
    </>
  );
}
