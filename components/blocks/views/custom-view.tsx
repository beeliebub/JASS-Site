import type { ReactNode } from "react";
import { parseItemFields } from "@/components/blocks/custom-fields/item-fields";
import type { BlockDefinitionWithFields, CustomFieldDef } from "@/components/blocks/custom-fields/types";
import { Section } from "@/components/blocks/section";
import { Markdown } from "@/components/markdown";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Picture } from "@/components/ui/picture";
import { Title, Words } from "@/components/words";

/** What stands in the place of a field: its content, or its controls in the editor. */
type FieldRenderer = (field: CustomFieldDef, inHeading?: boolean) => ReactNode;

/** What a visitor sees of a field. Null while it is empty, so that its place closes up. */
export function customField(field: CustomFieldDef, value: unknown, inHeading = false): ReactNode {
  const { fieldType, label } = field;
  const text = typeof value === "string" ? value : "";
  const config = (field.config && typeof field.config === "object" ? field.config : {}) as { allowNewTab?: boolean; options?: { value: string; label: string }[] };
  // "Yes" or "12" alone would say nothing.
  const withLabel = (content: ReactNode) => (
    <p>
      <b>
        <Words>{label}</Words>
      </b>
      : {content}
    </p>
  );

  switch (fieldType) {
    case "text":
      if (!text) return null;
      return inHeading ? <Title>{text}</Title> : <p><Words>{text}</Words></p>;
    case "richText":
      return text ? <Markdown titled>{text}</Markdown> : null;
    case "number":
      return typeof value === "number" ? withLabel(value) : null;
    case "boolean":
      return withLabel(value ? "Yes" : "No");
    case "select":
      return text ? withLabel(<Words>{config.options?.find((option) => option.value === text)?.label ?? text}</Words>) : null;
    case "color":
      return text
        ? withLabel(
            <>
              <span aria-hidden="true" className="swatch" style={{ backgroundColor: text }} /> <code>{text}</code>
            </>,
          )
        : null;
    case "image":
      return text ? (
        <figure className="picture">
          <Picture src={text} alt="" />
        </figure>
      ) : null;
    case "link": {
      if (!text) return null;
      const sign = (
        <span className="board">
          <span>
            <Words>{label}</Words>
          </span>
        </span>
      );
      if (config.allowNewTab) {
        return (
          <a href={text} target="_blank" rel="noopener noreferrer" className="go tone-accent">
            {sign}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        );
      }
      return text.startsWith("/") ? <PanelAwareLink href={text} className="go tone-accent">{sign}</PanelAwareLink> : <a href={text} className="go tone-accent">{sign}</a>;
    }
    case "repeater": {
      const items = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
      if (items.length === 0) return null;
      return (
        <ul className="fields-list">
          {items.map((item, index) => (
            <CustomItem key={index} fields={parseItemFields(field.config)} renderField={(itemField, asName) => customField(itemField, item[itemField.key], asName)} />
          ))}
        </ul>
      );
    }
    default:
      return null;
  }
}

/** One entry of a list. Its first text is its name, unless there is nothing else in it. */
export function CustomItem({ fields, renderField, controls }: { fields: CustomFieldDef[]; renderField: FieldRenderer; controls?: ReactNode }) {
  const name = fields.length > 1 ? fields.find(({ fieldType }) => fieldType === "text") : undefined;
  return (
    <li className="fields">
      {fields.map((field) => (field === name ? <Heading key={field.key} level="h3">{renderField(field, true)}</Heading> : <Place key={field.key}>{renderField(field)}</Place>))}
      {controls}
    </li>
  );
}

function Heading({ level: Level, children }: { level: "h2" | "h3"; children: ReactNode }) {
  return children && <Level>{children}</Level>;
}

const Place = ({ children }: { children: ReactNode }) => children;

/** Arranges the fields of a block type. The editor uses the same layouts with its controls in them. */
export function CustomLayout({ definition, renderField }: { definition: BlockDefinitionWithFields; renderField: FieldRenderer }) {
  const fields = [...definition.fields].sort((a, b) => a.order - b.order);
  const first = (type: CustomFieldDef["fieldType"]) => fields.find((field) => field.fieldType === type);
  const allBut = (...placed: (CustomFieldDef | undefined)[]) => fields.filter((field) => !placed.includes(field)).map((field) => <Place key={field.key}>{renderField(field)}</Place>);

  if (definition.layout === "repeaterGrid") {
    const list = first("repeater");
    const content = list && renderField(list);
    return (
      <Section margin={content && <h2><Title>{list.label}</Title></h2>} flow={!content}>
        {content && <div className="fields-grid">{content}</div>}
        <div className="fields">{allBut(list)}</div>
      </Section>
    );
  }

  if (definition.layout === "banner" || definition.layout === "split") {
    const media = first("image"), title = first("text"), body = first("richText"), button = first("link");
    const picture = media && renderField(media);
    const heading = title && <Heading level="h2">{renderField(title, true)}</Heading>;
    const others = (
      <>
        {body && renderField(body)}
        {button && renderField(button)}
        {allBut(media, title, body, button)}
      </>
    );
    if (definition.layout === "split" && picture) {
      return (
        <Section wide flow>
          <div className="split">
            {picture}
            <div className="fields">
              {heading}
              {others}
            </div>
          </div>
        </Section>
      );
    }
    return (
      <>
        {picture && (
          <Section wide flow>
            {picture}
          </Section>
        )}
        <Section margin={heading} flow>
          <div className="fields">{others}</div>
        </Section>
      </>
    );
  }

  return (
    <Section flow>
      <div className="fields">{allBut()}</div>
    </Section>
  );
}

/** An admin's own HTML, in the type of an article. Only admins write templates; what is filled in was escaped or sanitized (lib/render-custom-html.ts). */
export function CustomHtml({ html }: { html: string }) {
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function CustomBlockView({ definition, data, renderedHtml }: { definition: BlockDefinitionWithFields; data: Record<string, unknown>; renderedHtml?: string }) {
  if (definition.renderMode === "html") {
    return (
      renderedHtml && (
        <Section flow>
          <CustomHtml html={renderedHtml} />
        </Section>
      )
    );
  }
  const show: FieldRenderer = (field, inHeading) => customField(field, data[field.key], inHeading);
  return definition.fields.some((field) => show(field)) && <CustomLayout definition={definition} renderField={show} />;
}
