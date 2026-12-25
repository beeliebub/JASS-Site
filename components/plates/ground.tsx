import { useId } from "react";
import { drawStrata } from "@/lib/plates/strata";
import { Plate } from "./plate";

/** Turf and soil across the whole width. It stands directly on the footer, which is what lies below. */
export function Strata() {
  const id = `${useId()}strata`;
  const { tile, width, height } = drawStrata();
  return (
    <svg className="strata" width="100%" height={height} aria-hidden="true">
      <defs>
        <pattern id={id} width={width} height={height} patternUnits="userSpaceOnUse" dangerouslySetInnerHTML={{ __html: tile }} />
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** How a page ends: somebody waves goodbye, standing behind the turf. Put it right before the footer. */
export function Ending() {
  return (
    <div className="ending" aria-hidden="true">
      <div className="wrap">
        <Plate name="goodbye" className="ending__goodbye" />
      </div>
      <Strata />
    </div>
  );
}
