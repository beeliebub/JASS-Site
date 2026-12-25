import type { OwnBlockBody } from "@/components/admin/own-blocks/draft";
import { exampleData } from "@/components/admin/own-blocks/snippets";
import { PreviewFrame } from "@/components/admin/preview-frame";
import { CustomBlockView } from "@/components/blocks/views/custom-view";
import { renderCustomHtml } from "@/lib/render-custom-html";

/** The block as visitors would see it, with something in every field. */
export function BlockPreview({ body }: { body: OwnBlockBody }) {
  const definition = { ...body, id: "preview", fields: body.fields.map((field) => ({ ...field, id: field.key })) };
  const data = exampleData(body.fields);
  return (
    <PreviewFrame title={`Preview of “${body.name || "New block"}”`}>
      <CustomBlockView definition={definition} data={data} renderedHtml={renderCustomHtml(definition, data)} />
    </PreviewFrame>
  );
}
