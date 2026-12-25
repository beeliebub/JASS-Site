import type { Material } from "../inks";
import { awning, barrel, chest, melon, planks, pumpkin } from "../parts/blocks";
import { LAND, meadow } from "../parts/land";
import { villager } from "../parts/mobs";
import { player } from "../parts/people";
import type { Scene } from "../scene";
import { B, hash, type Model } from "../voxel";

/** A stall as in a village: four fence posts with wool on top, and between those in front a counter for two kinds of goods. */
export function stall(model: Model, x: number, y: number, z: number, cloth: Material, goods: readonly ((model: Model, x: number, y: number, z: number) => void)[]): void {
  for (const a of [0, 3]) for (const b of [0, 2]) model.box((x + a) * B + 3, y, (z + b) * B + 3, 2, 3 * B, 2, "plank.6");
  model.box((x + 1) * B, y, (z + 2) * B, 2 * B, B, B, planks);
  goods.forEach((put, i) => put(model, (x + 1 + i) * B, y + B, (z + 2) * B));
  awning(model, x * B, y + 3 * B, z * B, 4, 3, cloth);
}

const fruit = (ink: Material) => (model: Model, x: number, y: number, z: number): void => {
  model.box(x, y, z, B, 3, B, "wood.10").box(x + 1, y + 2, z + 1, 6, 1, 6, (i, _j, k) => (hash(i, k) < 0.6 ? ink : "wood.40"));
};

export const market: Scene = {
  build() {
    const model = meadow(7, 7, 7, (_x, z) => (z === 4 || z === 5 ? "path" : "grass"));
    stall(model, 1, LAND, 1, "red", [fruit("red"), fruit("ore")]);
    villager(model, 5 * B + 5, LAND, 3 * B + 4, "z");
    player(model, 5 * B + 5, LAND, 5 * B + 6, { to: "-z", arms: "out", shirt: "red" });
    model.box(5 * B + 7, LAND + 11, 5 * B, 2, 3, 2, "leaf.-30");
    barrel(model, 0, LAND, 3 * B);
    pumpkin(model, 0, LAND, 5 * B);
    pumpkin(model, 6 * B, LAND, 0);
    melon(model, 6 * B, LAND, B);
    return { model };
  },
};

/** Every step is worth more than the one before. */
export const ranks: Scene = {
  build() {
    const model = meadow(7, 7, 9);
    const steps: readonly Material[] = ["pink.24", "iron.-20", "straw", "leaf.-14", "diamond"];
    steps.forEach((ink, i) => {
      for (let up = 0; up <= i; up++) model.box(2 * B, LAND + up * B, (5 - i) * B, 3 * B, B, B, (x, y, z) => (x % B === 0 || y % B === 0 || (z % B === 0) ? shadeOf(ink) : ink));
    });
    const top = LAND + 5 * B;
    player(model, 3 * B + 4, top, B + 4, { arms: "up", shirt: "red" });
    chest(model, 5 * B, LAND, 4 * B);
    return { model };
  },
};

function shadeOf(ink: Material): Material {
  const [name, step] = ink.split(".");
  return `${name}.${Number(step ?? 0) + 12}` as Material;
}

/** The roulette board of the server: a ring of red and black wool with one green field. The snowball runs on it. */
export const casino: Scene = {
  build() {
    const model = meadow(8, 8, 6, (x, z) => (x > 0 && z > 0 && x < 7 && z < 7 ? "plank" : "grass"));
    const [middle, y] = [4 * B, LAND];
    for (let x = 6; x < 58; x++) {
      for (let z = 6; z < 58; z++) {
        const ink = onBoard(x - middle + 0.5, z - middle + 0.5);
        if (ink) model.box(x, y, z, 1, 2, 1, ink);
      }
    }
    model.box(middle + 4, y + 2, middle + 18, 2, 2, 2, "white");
    player(model, 7 * B + 4, LAND, 4 * B, { to: "-x", arms: "out", shirt: "red" });
    return { model };
  },
};

/** 37 fields on the outside, three rings of terracotta for the dozens, and red and black in the middle. */
function onBoard(across: number, forward: number): Material | null {
  const fromMiddle = Math.hypot(across, forward);
  if (fromMiddle > 25) return null;
  // The green field is where the row of red and black begins again. It lies on the left, where nobody stands before it.
  const turn = (Math.atan2(forward, across) / (2 * Math.PI) + 0.611) % 1;
  if (fromMiddle > 15) {
    const field = Math.floor(turn * 37);
    return field === 36 ? "leaf" : field % 2 ? "red" : "dark";
  }
  if (fromMiddle > 9) return (["slate", "straw.10", "ore"] as const)[Math.floor(turn * 3) % 3];
  return turn < 0.5 ? "red" : "dark";
}
