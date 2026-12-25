import { inkOf, LEFT, RIGHT, SUN, TOP, type Face } from "./inks";
import { faceAt, type Surface } from "./surface";
import type { Tracer } from "./trace";
import { B, hash, type Model } from "./voxel";

/**
 * The small marks between the inks and the lines: hatching on everything that faces away from the light, tufts of
 * grass, pebbles, leaves, and dashes in slate.
 */

/** The width of a cube on paper is this part of its edge. */
export const HALF_WIDTH = Math.sqrt(3) / 2;

const HATCH_WIDTH = 0.55;
const TUFT = { height: 4.2, spread: 2.6, lean: 1.3, side: 3 };

const round = (value: number): number => Number(value.toFixed(2));

/** The hatching. Two patterns, because the lines follow the faces of the cubes. */
export function hatchPatterns(id: string, scale: number, spacing: number): string {
  const gap = round(spacing / (HALF_WIDTH * scale));
  const line = `stroke-width="${round(HATCH_WIDTH / (HALF_WIDTH * scale))}"`;
  const middle = round(gap / 2);
  return (
    `<defs><pattern id="${id}h" width="${gap}" height="9" patternUnits="userSpaceOnUse"><path class="mh" d="M${middle} 0V9" ${line}/></pattern>` +
    `<pattern id="${id}s" width="9" height="${gap}" patternUnits="userSpaceOnUse"><path class="mh" d="M0 ${middle}H9" ${line}/></pattern></defs>`
  );
}

/** Hatches the right faces, and every top face that lies in shadow. */
export function hatching(id: string, surface: Surface, tracer: Tracer): string {
  const right = surface.seen.filter((t) => surface.face[t] === RIGHT);
  const shadow = surface.seen.filter((t) => surface.face[t] === TOP && surface.tone[t] !== SUN);
  return (
    (right.length ? `<path fill="url(#${id}h)" d="${tracer.area(right)}"/>` : "") +
    (shadow.length ? `<path fill="url(#${id}s)" d="${tracer.area(shadow)}"/>` : "")
  );
}

/** Tufts, pebbles, dashes and leaves. `tufts` is the share of grass blocks that grows a tuft. */
export function smallMarks(model: Model, surface: Surface, scale: number, tufts: number): string {
  const { columns } = surface;
  const inks = model.materials.map((name) => (name === null ? "" : inkOf(name)));
  const marks = { tuft: "", pebble: "", dash: "", leaf: "" };
  const tuft = tuftPath(scale);
  for (const t of surface.seen) {
    if (t & 1) continue; // two triangles make one face, and one mark is enough
    const point = t >> 1;
    const x = surface.x[t];
    const y = surface.y[t];
    const z = surface.z[t];
    const face = faceAt(surface, t);
    switch (inks[surface.material[t]]) {
      case "grass":
        if (face === TOP && isChosen(x, y, z, face, tufts)) marks.tuft += tuft(point % columns, Math.floor(point / columns));
        break;
      case "leaf":
        if (face === TOP && isChosen(x, y, z, face, 0.75)) marks.leaf += `${moveTo(point, columns, 0.2)}h.9v.9`;
        break;
      case "soil":
        if (face !== TOP && hash(x, y, z, 7) < 0.085) marks.pebble += `${moveTo(point, columns, 0.7)}h.01`;
        break;
      case "sand":
        if (hash(x, y, z, 9) < 0.07) marks.pebble += `${moveTo(point, columns, 0.6)}h.01`;
        break;
      case "slate":
        if (face !== TOP && hasDash(model, x, y, z, face)) marks.dash += `${moveTo(point, columns, 0.5)}${face === LEFT ? "h1.8" : "v1.8"}`;
        break;
    }
  }
  return path("mt", marks.tuft) + path("md", marks.pebble) + path("ms", marks.dash) + path("ml", marks.leaf);
}

export function path(className: string, d: string): string {
  return d ? `<path class="${className}" d="${d}"/>` : "";
}

function moveTo(point: number, columns: number, offset: number): string {
  return `M${round((point % columns) + offset)} ${round(Math.floor(point / columns) + offset)}`;
}

/** Picks one cube in a share of the blocks, never at the edge of a block. */
function isChosen(x: number, y: number, z: number, face: Face, share: number): boolean {
  const [blockX, blockY, blockZ] = [Math.floor(x / B), Math.floor(y / B), Math.floor(z / B)];
  return (
    x % B === 1 + Math.floor(hash(blockX, blockY, blockZ, 3) * (B - 2)) &&
    z % B === 1 + Math.floor(hash(blockX, blockY, blockZ, 5) * (B - 2)) &&
    hash(blockX, blockY, blockZ, 11 + face) < share
  );
}

/** Slate breaks in layers: a short dash on every second layer, never across the edge of the drawing. */
function hasDash(model: Model, x: number, y: number, z: number, face: Face): boolean {
  if (y % 2 !== 0) return false;
  const [along, end] = face === LEFT ? [x, model.width] : [z, model.depth];
  return along % 3 === 0 && along + 2 < end && hash(Math.floor(along / 3), y, z, face) < 0.4;
}

/** Three blades of grass, upright on paper although the path is written in the slanted grid. */
function tuftPath(scale: number): (u: number, v: number) => string {
  const slanted = (right: number, down: number): [number, number] => [
    down / scale + right / (2 * HALF_WIDTH * scale),
    down / scale - right / (2 * HALF_WIDTH * scale),
  ];
  const blade = (u: number, v: number, foot: number, lean: number, height: number): string => {
    const [footU, footV] = slanted(foot, 0);
    const [tipU, tipV] = slanted(lean, -height);
    return `M${round(u + 0.5 + footU)} ${round(v + 0.5 + footV)}l${round(tipU)} ${round(tipV)}`;
  };
  return (u, v) =>
    blade(u, v, 0, 0, TUFT.height) +
    blade(u, v, -TUFT.spread, -TUFT.lean, TUFT.side) +
    blade(u, v, TUFT.spread, TUFT.lean, TUFT.side);
}
