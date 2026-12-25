import { chest, claimBorder, house, signArm } from "../parts/built";
import { LAND, meadow, oak, pine, slab } from "../parts/land";
import { warden } from "../parts/people";
import { heap } from "../parts/things";
import { scene } from "../scene";
import { B, type Model } from "../voxel";

/** A claim: house and friend inside, trouble outside. */
export const shield = scene({
  marks: [
    { at: "border", side: "right", height: 16, words: "The border" },
    { at: "visitor", side: "left", height: 95, words: "Stopped" },
  ],
  build() {
    const model = meadow(11, 11, 8);
    claimBorder(model, 4, LAND, 4, 45, 45);
    house(model, 10, LAND, 9, { width: 26, depth: 20, wall: 13, door: 4 });
    chest(model, 7 * B, LAND, 5 * B + 4);
    warden(model, 3 * B - 1, LAND, 6 * B, { arms: "wave" });
    warden(model, 5 * B + 1, LAND, 9 * B + 1, { hat: null, shirt: "red", legs: "dark", arms: "hold", tool: "pick" });
    return { model, points: { border: [49, LAND, 17], visitor: [5 * B + 4, 3 * B, 9 * B + 3] } };
  },
});

/** Digging under a claim to get at a chest is against the rules. It also doesn't stay secret for long. */
export const border = scene({
  build() {
    const model = slab(11, 8, 9, () => 5, { soil: 1 });
    const top = 5 * B;
    const line = 4 * B;
    model.box(line, top - 1, 0, 1, 1, model.depth, "claim");
    for (const z of [2, 8 * B - 3]) {
      model.box(line, top, z, 1, 7, 1, "wood");
      model.box(line, top + 7, z - 1, 2, 2, 2, "claim");
    }
    secretTunnel(model, top);
    chest(model, 8 * B - 2, top, 6 * B);
    warden(model, 9 * B + 1, top, 5 * B, { arms: "wave" });
    heap(model, 2, top, 4 * B, 12, "stone");
    oak(model, 9 * B, top, B + 5, { radius: 7, trunk: 7, crown: 7 });
    return { model, points: {} };
  },
});

/** Cut open at the front: down on one side of the line, along, and nearly up again below the chest. */
function secretTunnel(model: Model, top: number): void {
  const front = 6 * B;
  const depth = model.depth - front;
  const floor = B + 2;
  model.box(B, floor, front, 2 * B, top, depth, null);
  model.box(B, floor, front, 9 * B, 2 * B + 3, depth, null);
  model.box(7 * B - 3, floor, front, 3 * B + 3, 3 * B + 2, depth, null);
  for (const prop of [3 * B, 5 * B + 3]) {
    model.box(prop, floor, front, 2, 2 * B + 3, 2, "wood");
    model.box(prop, floor + 2 * B + 1, front, 2, 2, depth, "wood");
  }
  model.box(4 * B + 4, floor, front + 4, 4, 5, 4, "straw");
  model.box(4 * B + 4, floor + 5, front + 4, 4, 1, 4, "dark");
  warden(model, 7 * B + 3, floor, front + 7, { hat: null, shirt: "red", legs: "dark", arms: "up" });
}

/** Where everybody arrives: a stone square with a signpost, and somebody who already knows the way. */
export const spawn = scene({
  build() {
    const model = meadow(9, 9, 9, (x, z) => (x === 4 || z === 4 ? "path" : "grass"));
    const square = 2 * B + 3;
    model.box(square, LAND - 1, square, 24, 1, 24, "stone.14");
    model.box(square + 1, LAND - 1, square + 1, 22, 1, 22, "stone");
    const post = 4 * B + 2;
    model.box(post - 2, LAND, post - 2, 6, 2, 6, "stone.10");
    model.box(post, LAND, post, 2, 28, 2, "wood");
    model.box(post - 1, LAND + 28, post - 1, 4, 1, 4, "wood.10");
    signArm(model, post + 2, LAND + 22, post, { along: "x", length: 15 });
    signArm(model, post, LAND + 16, post + 2, { along: "z", length: 15 });
    signArm(model, post, LAND + 10, post, { along: "x", length: 14, back: true });
    model.box(post + 2, LAND + 21, post, 15, 5, 1, "straw");
    model.box(post, LAND + 15, post + 2, 1, 5, 15, "straw");
    warden(model, 6 * B, LAND, 5 * B + 3, { arms: "wave" });
    warden(model, 2 * B - 4, LAND, 6 * B, { to: "x", arms: "up", shirt: "water" });
    pine(model, B, LAND, B, { tiers: 4, radius: 5, trunk: 3 });
    pine(model, 8 * B - 1, LAND, B - 1, { tiers: 3, radius: 4, trunk: 3 });
    return { model, points: {} };
  },
});

/** A camp for the night: a striped tent, a fire, and somebody who waves you over. */
export const camp = scene({
  build() {
    const model = meadow(9, 9, 9);
    tent(model, 4, LAND, 5, 26, 26);
    campFire(model, 6 * B + 3, LAND, 6 * B + 4);
    model.box(3 * B, LAND, 7 * B + 5, 14, 3, 4, "wood"); // a log to sit on
    warden(model, 3 * B + 5, LAND + 1, 7 * B + 6, { to: "x", low: true, arms: "out" });
    warden(model, 8 * B - 3, LAND, 3 * B + 2, { arms: "wave", shirt: "water" });
    chest(model, 6 * B + 1, LAND, B + 1);
    model.box(7 * B + 4, LAND, B, 5, 5, 5, "wood.8");
    model.box(7 * B + 5, LAND + 5, B + 1, 3, 1, 3, "straw");
    pine(model, B - 1, LAND, 7 * B - 2, { tiers: 4, radius: 5, trunk: 3 });
    return { model, points: {} };
  },
});

/** The ridge runs away from the viewer, so that the open front shows. */
function tent(model: Model, x: number, y: number, z: number, width: number, depth: number): void {
  for (let step = 0; step * 4 < width; step++) {
    model.box(x + step * 2, y + step * 3, z, width - step * 4, 3, depth, (_x, _y, k) => (Math.floor((k - z) / 5) % 2 ? "white" : "red"));
  }
  for (let step = 0; step < 5; step++) {
    const opening = [x + 5 + step * 2, y + step * 3, width - 10 - step * 4] as const;
    model.box(opening[0], opening[1], z + depth - 7, opening[2], 3, 7, null);
    model.box(opening[0], opening[1], z + depth - 8, opening[2], 3, 1, "dark");
  }
  model.box(x + 7, y, z + depth - 7, 12, 2, 9, "water.6"); // a bed roll
  model.box(x + 7, y, z + depth - 7, 12, 2, 3, "white");
}

function campFire(model: Model, x: number, y: number, z: number): void {
  for (const [a, b] of [[-4, -1], [-3, 2], [0, 4], [3, 2], [4, -1], [2, -4], [-2, -4]]) model.box(x + a, y, z + b, 2, 2, 2, "stone");
  model.box(x - 2, y, z, 6, 1, 1, "wood");
  model.box(x, y, z - 2, 1, 1, 6, "wood");
  model.box(x - 1, y + 1, z - 1, 4, 2, 4, "lava");
  model.box(x, y + 3, z, 2, 3, 2, "lava");
  model.box(x, y + 1, z + 3, 2, 2, 1, "straw");
  model.box(x, y + 6, z, 1, 2, 1, "straw");
  model.box(x + 3, y + 1, z, 1, 2, 2, "straw");
}
