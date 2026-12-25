import type { CSSProperties } from "react";
import { Words } from "@/components/words";

type TagPillTag = { name: string; color: string };

/** The color of a tag is only a dot beside its name. Admins pick any color, and the name has to be readable on every page. */
export function TagPill({ tag: { name, color }, className = "" }: { tag: TagPillTag; className?: string }) {
  return (
    <span className={`tag ${className}`} style={{ "--tag": color } as CSSProperties}>
      <Words>{name}</Words>
    </span>
  );
}
