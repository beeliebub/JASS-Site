import type { ComponentProps } from "react";
import { getImageProps } from "next/image";

/**
 * An admin's image in the size a screen needs. The site scales its own uploads; pictures from other sites are
 * shown as they are. `width` and `height` are the picture's real size: they reserve its place, so the text
 * below does not jump when it arrives. Inside a text there is only the address, so an upload carries its size there
 * (`#800x600`, see lib/upload-image.ts).
 */
export function Picture({ src, alt, width, height, sizes = "100vw", ...rest }: Omit<ComponentProps<"img">, "src" | "alt" | "width" | "height"> & { src: string; alt: string; width?: number; height?: number }) {
  const [, own, ownWidth, ownHeight] = /^(\/api\/uploads\/images\/[^#]+)(?:#(\d+)x(\d+))?$/.exec(src) ?? [];
  const known = width && height ? { width, height } : ownWidth ? { width: Number(ownWidth), height: Number(ownHeight) } : undefined;
  const scaled = known && own ? getImageProps({ src: own, alt, sizes, ...known }).props : { src, loading: "lazy" as const, decoding: "async" as const, ...known };
  // eslint-disable-next-line @next/next/no-img-element -- the scaled sources come from next/image; its client component would only add script.
  return <img {...scaled} alt={alt} {...rest} style={{ ...rest.style }} />;
}
