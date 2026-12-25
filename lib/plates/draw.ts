import { fillFor } from "./inks";
import { faceAt, surfaceOf, toneAt, type Surface } from "./surface";
import { Tracer } from "./trace";
import type { Model, Point } from "./voxel";

/** How a scene is printed. Plates share one look, the landscape is larger. */
export type Look = {
  /** The edge of a small cube, in units of the drawing. */
  scale: number;
  /** Free space around the drawing, in the same units. */
  padding: number;
};

/** The frame of a drawing on paper: where the grid begins, and the size. */
type Frame = { left: number; top: number; width: number; height: number };

export type Drawing = {
  /** What goes inside the <svg>. */
  body: string;
  width: number;
  height: number;
  /** Where the named points of the scene are, in percent of the width and the height. */
  at: Record<string, readonly [x: number, y: number]>;
};

/** The width of a cube on paper is this part of its edge. */
const HALF_WIDTH = Math.sqrt(3) / 2;

const round = (value: number): number => Number(value.toFixed(3));

/** Draws a model. `points` are places somebody wants to find again on paper. */
export function draw(model: Model, points: Record<string, Point>, look: Look): Drawing {
  const surface = surfaceOf(model);
  const frame = frameOf(surface, look);
  return {
    body: `<g transform="${matrixFor(frame, look.scale)}">${inkPaths(model, surface)}</g>`,
    width: round(frame.width),
    height: round(frame.height),
    at: Object.fromEntries(Object.entries(points).map(([name, point]) => [name, onPaper(point, surface.shift, frame, look.scale)])),
  };
}

function frameOf({ seen, columns }: Surface, { scale, padding }: Look): Frame {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const t of seen) {
    const point = t >> 1;
    const column = point % columns;
    const row = Math.floor(point / columns);
    left = Math.min(left, column - row - 1);
    right = Math.max(right, column - row + 1);
    top = Math.min(top, column + row);
    bottom = Math.max(bottom, column + row + 2);
  }
  return {
    left: left * HALF_WIDTH * scale - padding,
    top: (top / 2) * scale - padding,
    width: (right - left) * HALF_WIDTH * scale + padding + padding,
    height: ((bottom - top) / 2) * scale + padding + padding,
  };
}

/** Paths are written in whole steps of the slanted grid. This puts them on paper. */
function matrixFor({ left, top }: Frame, scale: number): string {
  const across = round(HALF_WIDTH * scale);
  const down = round(0.5 * scale);
  return `matrix(${across} ${down} ${round(-HALF_WIDTH * scale)} ${down} ${round(-left)} ${round(-top)})`;
}

function onPaper([x, y, z]: Point, shift: number, frame: Frame, scale: number): [number, number] {
  const across = (x - z) * HALF_WIDTH * scale - frame.left;
  const down = ((x + z) / 2 - y) * scale + shift * scale - frame.top;
  return [round((across / frame.width) * 100), round((down / frame.height) * 100)];
}

/** One path for each ink. Below them lies the whole shape in one color, so that no paper shines through the seams. */
function inkPaths(model: Model, surface: Surface): string {
  const tracer = new Tracer(surface.columns, surface.rows);
  const areas = new Map<string, number[]>();
  const known = new Map<number, number[]>();
  for (const t of surface.seen) {
    const kind = (surface.material[t] * 3 + surface.face[t]) * 3 + surface.tone[t];
    let area = known.get(kind);
    if (!area) {
      const material = model.materials[surface.material[t]];
      if (material === null) continue;
      const fill = fillFor(material, faceAt(surface, t), toneAt(surface, t));
      area = areas.get(fill) ?? [];
      areas.set(fill, area);
      known.set(kind, area);
    }
    area.push(t);
  }
  let paths = `<path class="pb" d="${tracer.area(surface.seen)}"/>`;
  for (const [fill, triangles] of areas) paths += `<path fill="${fill}" d="${tracer.area(triangles)}"/>`;
  return paths;
}
