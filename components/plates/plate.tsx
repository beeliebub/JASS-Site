import { useId, type CSSProperties } from "react";
import { drawPlate, fieldMarksOf, type DrawingName, type FieldMark, type Plate as Drawing } from "@/lib/plates";

export type PlateProps = {
  name: DrawingName;
  /** What the drawing shows, for people who can't see it. Leave it out where the text beside it already says so. */
  title?: string;
  /** A few words at the edge, with lines to what they name. They disappear when the drawing gets small. */
  marks?: boolean;
  /** For about 200 pixels, as in a list to choose from: thinner lines, so that the inks still show. */
  small?: boolean;
  className?: string;
};

/**
 * A drawing. It takes the width it is given and the colors of the theme around it. Runs on the server for visitors and
 * in the browser for editors, so it must stay free of anything that only one of them has.
 */
export function Plate({ name, title, marks = false, small = false, className = "" }: PlateProps) {
  const drawing = drawPlate(name, { id: useId() + name });
  const words = marks ? fieldMarksOf(name) : [];
  return (
    <span className={`plate-frame ${words.length ? "plate-frame--marks " : ""}${small ? "plate-frame--small " : ""}${className}`}>
      <PlateDrawing drawing={drawing} title={title} />
      {words.length > 0 && <FieldMarks marks={words} at={drawing.at} />}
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

/** An average letter in pixels, and the narrowest drawing with words (app/styles/plates.css). They fit on one line there. */
const LETTER = 7.7;
const NARROWEST = 300;
/** In percent. Two shelves at the same height must not touch. */
const LONGEST_SHELF = 46;

function shelfLength(words: string): number {
  return Number(Math.min(LONGEST_SHELF, ((words.length * LETTER + 6) / NARROWEST) * 100).toFixed(1));
}

/** Hidden from screen readers: without the drawing the words make no sense, and the text beside it says the same. */
function FieldMarks({ marks, at }: { marks: readonly FieldMark[]; at: Drawing["at"] }) {
  const lines = marks.map((mark) => {
    const [from, to] = mark.side === "left" ? [0, shelfLength(mark.words)] : [100, 100 - shelfLength(mark.words)];
    return `M${from} ${mark.height}H${to}L${at[mark.at].join(" ")}`;
  }).join("");
  return (
    <span aria-hidden="true">
      <svg className="plate-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path className="plate-lines__case" d={lines} />
        <path className="plate-lines__line" d={lines} />
      </svg>
      {marks.map((mark) => (
        <span key={mark.at}>
          <span className={`plate-words plate-words--${mark.side}`} style={{ width: `${shelfLength(mark.words)}%`, "--y": `${mark.height}%` } as CSSProperties}>{mark.words}</span>
          <i className="plate-point" style={placeStyle(at[mark.at])} />
        </span>
      ))}
    </span>
  );
}
