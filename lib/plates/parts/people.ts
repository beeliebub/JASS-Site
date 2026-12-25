import type { Ink } from "../inks";
import type { Model, Paint } from "../voxel";

/** The way somebody or something looks: "x" is to the lower right, "z" to the lower left. */
export type Facing = "x" | "z";

/**
 * Returns a way to fill boxes measured from a figure: across it, up, and forward in the direction it looks. So a part
 * is written once and can stand either way.
 */
export function facing(model: Model, x: number, y: number, z: number, to: Facing) {
  return (across: number, up: number, forward: number, width: number, height: number, depth: number, paint: Paint) =>
    to === "x"
      ? model.box(x + forward, y + up, z + across, depth, height, width, paint)
      : model.box(x + across, y + up, z + forward, width, height, depth, paint);
}

type Box = ReturnType<typeof facing>;

/** What the arms do. "hold" and "raise" leave the tool in the right hand, in front of the body or above the head. */
export type Arms = "down" | "up" | "out" | "hold" | "raise" | "wave";
export type Tool = "pick" | "hammer" | "sword";

type ArmPose = "down" | "up" | "out" | "wave";
const POSES: Record<Arms, readonly [left: ArmPose, right: ArmPose]> = {
  down: ["down", "down"],
  up: ["up", "up"],
  out: ["out", "out"],
  hold: ["down", "out"],
  raise: ["down", "up"],
  wave: ["down", "wave"],
};

export type WardenLook = {
  to?: Facing;
  arms?: Arms;
  tool?: Tool;
  pack?: boolean;
  shirt?: Ink;
  legs?: Ink;
  /** The flat hat makes the warden. Somebody without a hat is a visitor. */
  hat?: Ink | null;
  /** Stands in a hole or behind something: only half of the legs is drawn. */
  low?: boolean;
  /** Sits: `y` is the top of the seat, and the lower legs hang down in front of it. */
  sits?: boolean;
};

/** The warden: two blocks tall and a flat hat. One stands in every drawing, so that its size can be judged. */
export function warden(model: Model, x: number, y: number, z: number, look: WardenLook = {}): void {
  const { to = "z", arms = "down", tool, pack = false, shirt = "cloth", legs = "pine", hat = "straw", low = false, sits = false } = look;
  const box = facing(model, x, y, z, to);
  const hip = sits ? 1 : low ? 2 : 4;
  for (const leg of [1, 3]) {
    if (sits) {
      box(leg, 0, 2, 1, 2, 3, legs);
      box(leg, -3, 4, 1, 3, 1, legs);
    } else {
      box(leg, 0, 0, 1, hip, 2, legs);
    }
  }
  box(1, hip - 1, 0, 3, 1, 2, legs);
  box(1, hip, 0, 3, 4, 2, shirt);
  box(1, hip + 4, 0, 3, 2, 2, "skin");
  if (hat) {
    box(0, hip + 6, -1, 5, 1, 4, hat);
    box(1, hip + 7, 0, 3, 1, 2, `${hat}.14`);
    box(1, hip + 8, 0, 3, 1, 2, hat);
  } else {
    box(1, hip + 6, 0, 3, 1, 2, "dark");
  }
  if (pack) box(1, hip + 1, -1, 3, 3, 1, "wood");

  const [left, right] = POSES[arms];
  arm(box, 0, hip, left, shirt);
  arm(box, 4, hip, right, shirt);
  if (tool) holdTool(box, hip, tool, right === "up");
}

function arm(box: Box, across: 0 | 4, hip: number, pose: ArmPose, shirt: Ink): void {
  switch (pose) {
    case "down":
      box(across, hip + 1, 0, 1, 3, 2, shirt);
      box(across, hip, 0, 1, 1, 2, "skin");
      break;
    case "up":
      box(across, hip + 3, 0, 1, 4, 2, shirt);
      box(across, hip + 7, 0, 1, 1, 2, "skin");
      break;
    case "out":
      box(across, hip + 2, 0, 1, 2, 5, shirt);
      box(across, hip + 2, 5, 1, 2, 1, "skin");
      break;
    case "wave": {
      // Well out from under the hat first, then up. Otherwise the brim hides the hand.
      const outward = across === 0 ? -1 : 1;
      box(across, hip + 1, 0, 1, 3, 2, shirt);
      box(outward < 0 ? across - 3 : across + 1, hip + 2, 0, 3, 2, 2, shirt);
      box(across + outward * 4, hip + 2, 0, 1, 7, 2, shirt);
      box(across + outward * 4, hip + 9, 0, 1, 2, 2, "skin");
      break;
    }
  }
}

function holdTool(box: Box, hip: number, tool: Tool, raised: boolean): void {
  switch (tool) {
    case "pick": {
      const forward = raised ? 0 : 5;
      const foot = raised ? hip + 5 : hip - 1;
      box(4, foot, forward, 1, 8, 1, "wood");
      box(4, foot + 7, forward - 3, 1, 1, 7, "iron");
      box(4, foot + 6, forward - 3, 1, 1, 1, "iron");
      box(4, foot + 6, forward + 3, 1, 1, 1, "iron");
      break;
    }
    case "hammer":
      box(4, hip + 6, 0, 1, 7, 1, "wood");
      box(3, hip + 12, -2, 3, 3, 5, "red");
      box(3, hip + 12, -2, 3, 3, 1, "iron");
      box(3, hip + 12, 2, 3, 3, 1, "iron");
      break;
    case "sword":
      box(4, hip + 1, 5, 1, 1, 1, "wood");
      box(4, hip + 2, 5, 1, 1, 1, "straw");
      box(4, hip + 3, 5, 1, 7, 1, "iron");
      break;
  }
}

/** Looking away along x, with the pack toward the viewer. */
export function wardenFromBehind(model: Model, x: number, y: number, z: number): void {
  const box = facing(model, x, y, z, "x");
  box(1, 0, 0, 1, 4, 2, "pine");
  box(3, 0, 0, 1, 4, 2, "pine");
  box(1, 3, 0, 3, 5, 2, "cloth");
  box(0, 5, 0, 1, 3, 2, "cloth");
  box(4, 5, 0, 1, 3, 2, "cloth");
  box(1, 4, 2, 3, 4, 2, "wood");
  box(1, 8, 2, 3, 1, 2, "wood.14");
  box(1, 8, 0, 3, 2, 2, "skin");
  box(0, 10, -1, 5, 1, 4, "straw");
  box(1, 11, 0, 3, 2, 2, "straw");
}
