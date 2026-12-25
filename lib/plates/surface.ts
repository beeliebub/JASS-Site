import { INDOORS, LEFT, RIGHT, SHADOW, SUN, TOP, type Face, type Tone } from "./inks";
import { B, type Model } from "./voxel";

/**
 * What can be seen of a model.
 *
 * In a true isometric view every small cube covers the same six triangles of a triangular grid, two for each face. So
 * the picture is worked out triangle by triangle: the cube nearest to the viewer gets it. Nothing hidden is ever drawn
 * and nothing overlaps.
 *
 * The points of the grid are counted in columns (x - y) and rows (z - y), moved up by the height of the model so that
 * none is negative. Between four points lie two triangles: number `point * 2` on the right, `point * 2 + 1` on the left.
 */
export type Surface = {
  /** Points in one row of the grid. */
  columns: number;
  rows: number;
  /** Added to a column and a row, so that none is negative. */
  shift: number;
  /** The numbers of all triangles in which something can be seen, in reading order. */
  seen: number[];
  /** For every triangle: the material (0: nothing there), the cube it belongs to, which face it is, and its light. */
  material: Uint8Array;
  x: Int16Array;
  y: Int16Array;
  z: Int16Array;
  face: Uint8Array;
  tone: Uint8Array;
};

export function faceAt(surface: Surface, triangle: number): Face {
  return surface.face[triangle] as Face;
}

export function toneAt(surface: Surface, triangle: number): Tone {
  return surface.tone[triangle] as Tone;
}

/** Finds the visible faces of a model and the light on them. */
export function surfaceOf(model: Model): Surface {
  const { width, height, depth, cells } = model;
  const columns = width + height + 2;
  const rows = depth + height + 2;
  const size = columns * rows * 2;
  const surface: Surface = {
    columns, rows, shift: height, seen: [],
    material: new Uint8Array(size), x: new Int16Array(size), y: new Int16Array(size), z: new Int16Array(size),
    face: new Uint8Array(size), tone: new Uint8Array(size),
  };
  const nearest = nearestCubes(model, columns, size, surface.face);
  const light = lightOn(model);
  /** The two triangles of a face have the same light. This is how far back the first of them is. */
  const backToFirst: Record<Face, number> = { [TOP]: 1, [LEFT]: 3, [RIGHT]: columns * 2 - 1 };
  for (let t = 0; t < size; t++) {
    const cube = nearest[t];
    if (cube < 0) continue;
    const face = faceAt(surface, t);
    const x = cube % width;
    const y = Math.floor(cube / (width * depth));
    const z = Math.floor(cube / width) - y * depth;
    const first = t - backToFirst[face];
    surface.seen.push(t);
    surface.material[t] = cells[cube];
    surface.x[t] = x;
    surface.y[t] = y;
    surface.z[t] = z;
    surface.tone[t] = nearest[first] === cube && surface.face[first] === face ? surface.tone[first] : light(x, y, z, face);
  }
  return surface;
}

/**
 * Every open face of every cube asks for its two triangles, and the one nearest to the viewer gets them. Returns the
 * number of that cube for each triangle, or -1, and writes down which of its faces it is.
 */
function nearestCubes({ width, height, depth, cells }: Model, columns: number, size: number, faces: Uint8Array): Int32Array {
  const cubes = new Int32Array(size).fill(-1);
  const nearness = new Int16Array(size);
  const layer = width * depth;

  const claim = (t: number, near: number, cube: number, face: Face): void => {
    if (cubes[t] >= 0 && near <= nearness[t]) return;
    cubes[t] = cube;
    nearness[t] = near;
    faces[t] = face;
  };

  for (let y = 0, cube = 0; y < height; y++) {
    for (let z = 0; z < depth; z++) {
      for (let x = 0; x < width; x++, cube++) {
        if (!cells[cube]) continue;
        // The point of the grid at the lower back corner of the cube. One layer of cubes is three steps nearer than
        // the one below: a line of sight meets a top face, then a side of the cube behind it, then a side of the next.
        const point = (z - y + height) * columns + x - y + height;
        const near = y * 3;
        if (y === height - 1 || !cells[cube + layer]) {
          const above = point - columns - 1;
          claim(above * 2, near + 2, cube, TOP);
          claim(above * 2 + 1, near + 2, cube, TOP);
        }
        if (z === depth - 1 || !cells[cube + width]) {
          claim((point - 1) * 2, near + 1, cube, LEFT);
          claim(point * 2 + 1, near, cube, LEFT);
        }
        if (x === width - 1 || !cells[cube + 1]) {
          claim((point - columns) * 2 + 1, near + 1, cube, RIGHT);
          claim(point * 2, near, cube, RIGHT);
        }
      }
    }
  }
  return cubes;
}

/** How far a shadow falls for each cube of height. */
const SHADOW_LENGTH = 0.75;
/** Something solid within this distance above counts as a roof. */
const ROOF_WITHIN = 5 * B;

/** Tells how a face is lit. The sun stands on the left: shadows fall along x, so their outline follows the grid. */
function lightOn(model: Model): (x: number, y: number, z: number, face: Face) => Tone {
  const { width, height, depth, cells } = model;
  const highest = highestInRow(model);

  const inShadow = (x: number, y: number, z: number): boolean => {
    for (let up = 1; y + up <= highest[z]; up++) {
      const from = x - Math.floor(0.5 + (up - 1) * SHADOW_LENGTH);
      const to = x - Math.floor(0.5 + up * SHADOW_LENGTH - 1e-6);
      if (from < 0) return false;
      const row = model.index(0, y + up, z);
      for (let i = from; i >= to && i >= 0; i--) if (cells[row + i]) return true;
    }
    return false;
  };
  const underRoof = (x: number, y: number, z: number, face: Face): boolean => {
    if (x >= width || z >= depth) return false;
    const top = Math.min(height - 1, highest[z], y + ROOF_WITHIN);
    for (let j = y + 1; j <= top; j++) if (cells[model.index(x, j, z)] && (face === TOP || isRoof(x, j, z, face))) return true;
    return false;
  };
  /** What sticks out of a wall only darkens it when it is broad: a roof does, a frame, a lever or an arrow doesn't. */
  const isRoof = (x: number, y: number, z: number, wall: Face): boolean =>
    wall === LEFT
      ? model.at(x, y, z + 1) > 0 && (model.at(x - 1, y, z + 1) > 0 || model.at(x + 1, y, z + 1) > 0)
      : model.at(x + 1, y, z) > 0 && (model.at(x + 1, y, z - 1) > 0 || model.at(x + 1, y, z + 1) > 0);

  return (x, y, z, face) => {
    // The open cube in front of the face decides whether it is indoors.
    if (underRoof(face === RIGHT ? x + 1 : x, y, face === LEFT ? z + 1 : z, face)) return INDOORS;
    return face === TOP && inShadow(x, y, z) ? SHADOW : SUN;
  };
}

/** The highest cube for each z, or -1. Nothing above it can throw a shadow, which saves most of the search. */
function highestInRow({ width, height, depth, cells }: Model): Int16Array {
  const layer = width * depth;
  return Int16Array.from({ length: depth }, (_, z) => {
    for (let y = height - 1; y >= 0; y--) {
      const row = y * layer + z * width;
      for (let x = 0; x < width; x++) if (cells[row + x]) return y;
    }
    return -1;
  });
}
