import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { Markdown } from "@/components/markdown";

export function TextView({ id, data: { markdown }, references: { openPages, titleBlock } }: BlockViewProps<"richText">) {
  return (
    <Section flow>
      <Markdown pages={openPages} titled={titleBlock !== id}>
        {markdown}
      </Markdown>
    </Section>
  );
}
