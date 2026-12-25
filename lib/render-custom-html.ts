import { remapColorsToTokens } from "@/lib/custom-html-colors";
import { renderRichTextToHtml } from "@/lib/custom-html-rich-text";
import { interpolateCustomHtmlTemplate, type CustomHtmlTemplateField } from "@/lib/custom-html-template";

type HtmlBlockDefinition = {
  renderMode: string;
  htmlTemplate: string | null;
  remapThemeColors: boolean;
  fields: readonly CustomHtmlTemplateField[];
};

/** The one way a template becomes HTML, on the pages as well as in the preview
 * of the editor, so that both escape and sanitize by the same rules. */
export function renderCustomHtml(
  definition: HtmlBlockDefinition,
  data: Readonly<Record<string, unknown>>,
): string | undefined {
  if (definition.renderMode !== "html" || !definition.htmlTemplate) return undefined;

  const interpolated = interpolateCustomHtmlTemplate(definition.htmlTemplate, definition.fields, data, {
    renderRichText: renderRichTextToHtml,
  });
  return definition.remapThemeColors ? remapColorsToTokens(interpolated) : interpolated;
}
