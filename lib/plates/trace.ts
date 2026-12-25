/**
 * Turns triangles of the grid into path data for an SVG. Neighboring triangles become one outline, so a whole
 * landscape is a few dozen paths.
 */

/** Six steps lead away from a point of a triangular grid. */
const DIRECTIONS = 6;

/**
 * Which points are joined to which. It behaves like a Map of short lists, but lives in flat memory that is used again
 * for every path: a landscape has some hundred thousand joints, and a Map for each path took most of the time.
 */
class Links {
  private readonly ends: Int32Array;
  private readonly count: Uint8Array;
  /** Where a point stands in `order`. Only its latest entry there counts. */
  private readonly turn: Int32Array;
  private order: number[] = [];

  constructor(points: number) {
    this.ends = new Int32Array(points * DIRECTIONS);
    this.count = new Uint8Array(points);
    this.turn = new Int32Array(points);
  }

  countAt(point: number): number {
    return this.count[point];
  }

  add(from: number, to: number): void {
    if (this.count[from] === 0) this.turn[from] = this.order.push(from) - 1;
    this.ends[from * DIRECTIONS + this.count[from]++] = to;
  }

  takeLast(from: number): number {
    return this.ends[from * DIRECTIONS + --this.count[from]];
  }

  /** All points with links, in the order in which they got their first one. Starts a new list for the next path. */
  takePoints(): number[] {
    const points = this.order.filter((point, i) => this.count[point] > 0 && this.turn[point] === i);
    this.order = [];
    return points;
  }
}

/** Writes a closed chain of points as compact path data; steps in the same direction become one. */
function writeChain(points: readonly number[], columns: number): string {
  let path = `M${points[0] % columns} ${Math.floor(points[0] / columns)}`;
  let du = 0;
  let dv = 0;
  const flush = () => {
    if (du === 0 && dv === 0) return;
    if (dv === 0) path += `h${du}`;
    else if (du === 0) path += `v${dv}`;
    else path += `l${du}${dv < 0 ? "" : " "}${dv}`;
    du = 0;
    dv = 0;
  };
  for (let i = 1; i < points.length; i++) {
    const [stepU, stepV] = stepBetween(points[i - 1], points[i], columns);
    const straight = du * stepV - dv * stepU === 0 && du * stepU + dv * stepV >= 0;
    if (!straight) flush();
    du += stepU;
    dv += stepV;
  }
  return `${path}z`; // "z" draws the last run by itself
}

function stepBetween(from: number, to: number, columns: number): [number, number] {
  return [(to % columns) - (from % columns), Math.floor(to / columns) - Math.floor(from / columns)];
}

/** One tracer serves all paths of a drawing. */
export class Tracer {
  private readonly links: Links;
  /** 1 for the triangles of the area that is being traced. */
  private readonly inside: Uint8Array;

  constructor(private readonly columns: number, rows: number) {
    this.links = new Links(columns * rows);
    this.inside = new Uint8Array(columns * rows * 2);
  }

  /** The outline of an area, given as the numbers of its triangles (see surface.ts). */
  area(triangles: readonly number[]): string {
    const { inside } = this;
    for (const triangle of triangles) inside[triangle] = 1;
    for (const triangle of triangles) this.linkOpenSides(triangle);
    for (const triangle of triangles) inside[triangle] = 0;
    let path = "";
    for (const start of this.links.takePoints()) {
      while (this.links.countAt(start) > 0) path += writeChain(this.cutLoop(start), this.columns);
    }
    return path;
  }

  /** Only sides without a neighbor belong to the outline. All run in the same sense of rotation, so they form loops. */
  private linkOpenSides(triangle: number): void {
    const { inside, links, columns } = this;
    const top = triangle >> 1;
    const bottom = top + columns + 1;
    if (triangle & 1) {
      if (!inside[triangle - 1]) links.add(top, bottom);
      if (!inside[(top + columns) * 2]) links.add(bottom, bottom - 1);
      if (!inside[(top - 1) * 2]) links.add(bottom - 1, top);
    } else {
      if (!inside[(top - columns) * 2 + 1]) links.add(top, top + 1);
      if (!inside[(top + 1) * 2 + 1]) links.add(top + 1, bottom);
      if (!inside[triangle + 1]) links.add(bottom, top);
    }
  }

  /** Follows an outline once around. The result starts on a corner, so that no straight side is written in two parts. */
  private cutLoop(start: number): number[] {
    const loop = [start];
    for (let at = this.links.takeLast(start); at !== start; at = this.links.takeLast(at)) loop.push(at);
    const corner = Math.max(0, loop.findIndex((point, i) => {
      const before = loop[(i + loop.length - 1) % loop.length];
      const after = loop[(i + 1) % loop.length];
      return point - before !== after - point;
    }));
    return [...loop.slice(corner), ...loop.slice(0, corner), loop[corner]];
  }
}
