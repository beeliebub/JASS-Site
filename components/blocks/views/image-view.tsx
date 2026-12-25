import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockData, BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { Picture } from "@/components/ui/picture";
import { buildImageStyle } from "@/lib/image-size";

/** The picture with its caption. Without a size of its own it is as large as it really is, or as wide as its column. */
export function ImageFrame({ data, caption }: { data: BlockData<"image">; caption?: ReactNode }) {
  const { src, alt, naturalWidth, naturalHeight } = data;
  return (
    <figure className="picture">
      <Picture src={src} alt={alt} width={naturalWidth} height={naturalHeight} sizes="(width < 48rem) 100vw, (width < 80rem) 66vw, 843px" style={buildImageStyle(data)} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export function ImageView({ data }: BlockViewProps<"image">) {
  if (!data.src) return null;
  return (
    <Section flow>
      <ImageFrame data={data} caption={data.caption && <InlineText>{data.caption}</InlineText>} />
    </Section>
  );
}
