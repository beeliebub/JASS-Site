import { fillFor } from "./inks";
import { penSteps, type Pen } from "./lines";
import { shoreLines } from "./shore";
import { faceAt, surfaceOf, toneAt, type Surface } from "./surface";
import { HALF_WIDTH, hatching, hatchPatterns, path, smallMarks } from "./texture";
import { Tracer } from "./trace";
import type { Model, Point } from "./voxel";

/** How a scene is printed. Plates share one look; the landscape is larger and gets finer marks. */
export type Look = {
  /** The edge of a small cube, in units of the drawing. */
  scale: number;
  /** Free space around the drawing, in the same units. */
  padding: number;
  /** The share of gaps between blocks of rock that is drawn. */
  joints: number;
  /** The share of grass blocks that grows a tuft. */
  tufts: number;
  /** The distance between two lines of hatching. */
  hatch: number;
};

/** The frame of a drawing on paper: where the grid begins, and the size. */
type Frame = { left: number; top: number; width: number; height: number };

export type Drawing = {
  /** What goes inside the <svg>. The ids of its two patterns begin with the `id` that was handed in. */
  body: string;
  width: number;
  height: number;
  /** Where the named points of the scene are, in percent of the width and the height. */
  at: Record<string, readonly [x: number, y: number]>;
};

const round = (value: number): number => Number(value.toFixed(3));

/** Back to front. The class names are explained in app/styles/plates.css. */
const PEN_CLASSES: readonly [Pen, string][] = [["joint", "pj"], ["light", "pe"], ["fold", "pc"], ["step", "po"], ["outline", "pa"]];

/** Draws a model. `points` are places somebody wants to find again on paper. */
export function draw(model: Model, points: Record<string, Point>, look: Look, id: string): Drawing {
  const whole = surfaceOf(model);
  const tracer = new Tracer(whole.columns, whole.rows);
  const frame = frameOf(whole, look);
  const matrix = matrixFor(frame, look.scale);

  // Blocks that are only penciled in get an outline and hide nothing, so the rest is drawn without them.
  const ghost = model.materials.indexOf("ghost");
  let penciled = "";
  let surface = whole;
  if (ghost > 0) {
    penciled = `<g class="pg" transform="${matrix}">${penPaths(model, onlyMaterial(whole, ghost), tracer, look)}</g>`;
    model.remove("ghost");
    surface = surfaceOf(model);
  }

  const inks = `<g class="pf">${inkPaths(model, surface, tracer)}</g>`;
  const marks =
    hatchPatterns(id, look.scale, look.hatch) +
    hatching(id, surface, tracer) +
    path("mw", shoreLines(model, surface)) +
    smallMarks(model, surface, look.scale, look.tufts);
  const pens = `<g class="pl">${penPaths(model, surface, tracer, look)}</g>`;
  return {
    body: `<g transform="${matrix}">${inks}${marks}${pens}</g>${penciled}`,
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
function inkPaths(model: Model, surface: Surface, tracer: Tracer): string {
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
  let paths = path("pb", tracer.area(surface.seen));
  for (const [fill, triangles] of areas) paths += `<path fill="${fill}" d="${tracer.area(triangles)}"/>`;
  return paths;
}

function penPaths(model: Model, surface: Surface, tracer: Tracer, look: Look): string {
  const steps = penSteps(model, surface, look.joints);
  return PEN_CLASSES.map(([pen, className]) => path(className, tracer.strokes(steps[pen]))).join("");
}

/** The same view with everything but one material taken away. Whatever stood in front of it still hides it. */
function onlyMaterial(surface: Surface, material: number): Surface {
  return { ...surface, material: surface.material.map((m) => (m === material ? m : 0)), seen: surface.seen.filter((t) => surface.material[t] === material) };
}
