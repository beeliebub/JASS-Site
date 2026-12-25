import type { CSSProperties } from "react";
import { drawPlate, type DrawingName, type Plate as Drawing } from "@/lib/plates";

export type PlateProps = {
  name: DrawingName;
  /** What the drawing shows, for people who can't see it. Leave it out where the text beside it already says so. */
  title?: string;
  className?: string;
};

/**
 * A drawing. It takes the width it is given and the colors of the theme around it. Runs on the server for visitors and
 * in the browser for editors, so it must stay free of anything that only one of them has.
 */
export function Plate({ name, title, className = "" }: PlateProps) {
  return (
    <span className={`plate-frame ${className}`}>
      <PlateDrawing drawing={drawPlate(name)} title={title} />
    </span>
  );
}

/** The markup inside comes from lib/plates alone: nothing anybody typed gets into it. */
export function PlateDrawing({ drawing, title }: { drawing: Drawing; title?: string }) {
  const label = title ? { role: "img", "aria-label": title } : { "aria-hidden": true };
  return <svg className="plate" viewBox={`0 0 ${drawing.width} ${drawing.height}`} {...label} dangerouslySetInnerHTML={{ __html: drawing.body }} />;
}

/** Sets a place in the drawing, for the rules in app/styles/plates.css. */
export function placeStyle([x, y]: readonly [number, number]): CSSProperties {
  return { "--x": `${x}%`, "--y": `${y}%` } as CSSProperties;
}
