import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { RuleItem, RuleSectionFrame } from "@/components/rules/rule-section";
import { Title } from "@/components/words";
import { withFirstNumbers } from "@/lib/rule-numbers";

export function RuleListView({ id: blockId, data: { layout = "rules" }, references: { sections } }: BlockViewProps<"ruleList">) {
  return withFirstNumbers(sections[blockId] ?? []).map(({ section: { id, title, description, rules }, first }) => (
    <RuleSectionFrame key={id} id={id} layout={layout} title={title && <Title>{title}</Title>} description={description && <InlineText>{description}</InlineText>} titles={rules.map((rule) => rule.title)}>
      {rules.map((rule, index) => (
        <RuleItem
          key={rule.id}
          layout={layout}
          // Rules are numbered through all sections, steps start again in each.
          number={layout === "rules" ? first + index : index + 1}
          heading={title ? "h3" : "h2"}
          title={<Title>{rule.title}</Title>}
          description={<InlineText>{rule.description}</InlineText>}
        />
      ))}
    </RuleSectionFrame>
  ));
}
