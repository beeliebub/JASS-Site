import { inkOf, TOP } from "./inks";
import type { Surface } from "./surface";
import { hash, type Model } from "./voxel";

/** The lines run at these distances from land, in small cubes. The further out, the more gaps they have. */
const DISTANCES = [1, 3, 6] as const;
const FARTHEST = 7;
const OPEN_WATER = 9;
const GAPS_PER_DISTANCE = 0.06;

type WaterCube = { x: number; y: number; z: number; toLand: number };

/** Lines on the water that follow the shore, as on old maps. Returned as path data, empty without water. */
export function shoreLines(model: Model, surface: Surface): string {
  const cubes = waterCubes(model, surface);
  let path = "";
  for (const cube of cubes.values()) {
    const u = cube.x - cube.y - 1 + surface.shift;
    const v = cube.z - cube.y - 1 + surface.shift;
    const nextX = cube.x + 1 < model.width ? cubes.get(placeOf(model, cube.x + 1, cube.z)) : undefined;
    const nextZ = cube.z + 1 < model.depth ? cubes.get(placeOf(model, cube.x, cube.z + 1)) : undefined;
    for (const distance of DISTANCES) {
      if (nextX && isLineBetween(cube, nextX, distance, distance)) path += `M${u + 1} ${v}v1`;
      if (nextZ && isLineBetween(cube, nextZ, distance, distance + 9)) path += `M${u} ${v + 1}h1`;
    }
  }
  return path;
}

function placeOf(model: Model, x: number, z: number): number {
  return x * model.depth + z;
}

/** A line runs where the distance to land passes one of the fixed values. */
function isLineBetween(cube: WaterCube, next: WaterCube, distance: number, salt: number): boolean {
  return next.toLand > distance !== cube.toLand > distance && hash(cube.x, cube.z, salt) > distance * GAPS_PER_DISTANCE;
}

/** Every cube whose water surface can be seen. */
function waterCubes(model: Model, surface: Surface): Map<number, WaterCube> {
  const isWater = model.materials.map((name) => name !== null && inkOf(name) === "water");
  const cubes = new Map<number, WaterCube>();
  for (const t of surface.seen) {
    if (surface.face[t] !== TOP || !isWater[surface.material[t]]) continue;
    const x = surface.x[t];
    const y = surface.y[t];
    const z = surface.z[t];
    const place = placeOf(model, x, z);
    if (!cubes.has(place)) cubes.set(place, { x, y, z, toLand: distanceToLand(model, isWater, x, y, z) });
  }
  return cubes;
}

/** Looks around in growing squares until one of them touches land, or something that stands in the water. */
function distanceToLand(model: Model, isWater: readonly boolean[], x: number, y: number, z: number): number {
  for (let distance = 1; distance <= FARTHEST; distance++) {
    for (let a = -distance; a <= distance; a++) {
      if (
        isLand(model, isWater, x + a, y, z - distance) || isLand(model, isWater, x + a, y, z + distance) ||
        isLand(model, isWater, x - distance, y, z + a) || isLand(model, isWater, x + distance, y, z + a)
      ) return distance;
    }
  }
  return OPEN_WATER;
}

function isLand(model: Model, isWater: readonly boolean[], x: number, y: number, z: number): boolean {
  const here = model.at(x, y, z);
  return (here > 0 && !isWater[here]) || model.at(x, y + 1, z) > 0;
}
