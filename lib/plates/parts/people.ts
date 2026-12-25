import type { Material } from "../inks";
import type { Model, Paint } from "../voxel";

/** The way somebody or something looks: "x" is to the lower right, "z" to the lower left, the other two are away. */
export type Facing = "x" | "z" | "-x" | "-z";

/**
 * Returns a way to fill boxes measured from the middle of a figure: across it, up, and forward in the direction it
 * looks. So a part is written once and can stand any way. The side with the higher numbers across is nearer to the viewer.
 */
export function facing(model: Model, x: number, y: number, z: number, to: Facing) {
  return (across: number, up: number, forward: number, width: number, height: number, depth: number, paint: Paint) => {
    const ahead = to === "x" || to === "z" ? forward : -forward - depth;
    return to === "x" || to === "-x"
      ? model.box(x + ahead, y + up, z + across, depth, height, width, paint)
      : model.box(x + across, y + up, z + ahead, width, height, depth, paint);
  };
}

export type Box = ReturnType<typeof facing>;

/** What the arms do. With a tool, the arm nearer to the viewer holds it. */
export type Arms = "down" | "up" | "out" | "both";
export type Tool = "pick" | "sword" | "hoe" | "shovel" | "bow" | "rod";

export type PlayerLook = {
  to?: Facing;
  arms?: Arms;
  tool?: Tool;
  /** What the tool is made of. */
  metal?: Material;
  shirt?: Material;
  legs?: Material;
  hair?: Material;
  skin?: Material;
  /** Sits: `y` is the top of the seat. */
  sits?: boolean;
  walks?: boolean;
};

/** A player with the measurements of the game: two blocks tall, the head as wide as the body. `x` and `z` are the middle. */
export function player(model: Model, x: number, y: number, z: number, look: PlayerLook = {}): void {
  const { to = "z", arms = "down", tool, metal = "iron", shirt = "water", legs = "water.38", hair = "wood.45", skin = "skin", sits = false, walks = false } = look;
  const box = facing(model, x, y, z, to);
  const hip = sits ? 0 : 6;
  for (const [across, stride] of [[-2, 1], [0, -1]] as const) {
    if (sits) {
      box(across, 0, -1, 2, 2, 5, legs);
      box(across, 0, 4, 2, 2, 1, "slate.20");
      continue;
    }
    const lean = walks ? stride : 0;
    box(across, 3, -1, 2, 3, 2, legs);
    box(across, 1, -1 + lean, 2, 2, 2, legs);
    box(across, 0, -1 + lean, 2, 1, 2, "slate.20");
  }
  box(-2, hip, -1, 4, 6, 2, shirt);
  head(box, hip + 6, skin, hair);
  arm(box, -4, hip, arms === "both" ? "out" : "down", shirt, skin);
  arm(box, 2, hip, arms === "both" ? "out" : arms, shirt, skin);
  if (tool) holdTool(box, tool, metal, arms === "up" ? { across: 5, up: hip + 10, forward: 0 } : { across: 3, up: hip + 2, forward: 5 });
}

function head(box: Box, up: number, skin: Material, hair: Material): void {
  box(-2, up, -2, 4, 4, 4, skin);
  box(-2, up + 1, -2, 4, 3, 2, hair);
  box(-2, up + 3, -2, 4, 1, 4, hair);
  for (const eye of [-2, 1]) box(eye, up + 2, 1, 1, 1, 1, "dark");
}

function arm(box: Box, across: number, hip: number, pose: Exclude<Arms, "both">, shirt: Material, skin: Material): void {
  switch (pose) {
    case "down":
      box(across, hip + 3, -1, 2, 3, 2, shirt);
      box(across, hip, -1, 2, 3, 2, skin);
      break;
    case "up":
      // A little outward, so that the arm doesn't cover the face.
      box(across, hip + 4, -1, 2, 3, 2, shirt);
      box(across + 1, hip + 6, -1, 2, 2, 2, shirt);
      box(across + 2, hip + 8, -1, 2, 4, 2, skin);
      break;
    case "out":
      box(across, hip + 4, -1, 2, 2, 3, shirt);
      box(across, hip + 4, 2, 2, 2, 3, skin);
      break;
  }
}

/** The tools as flat as in the game, upright in the hand. `up` is the lower end of the handle. */
function holdTool(box: Box, tool: Tool, metal: Material, { across, up, forward }: { across: number; up: number; forward: number }): void {
  const part = (rise: number, ahead: number, height: number, depth: number, paint: Paint) => box(across, up + rise, forward + ahead, 1, height, depth, paint);
  switch (tool) {
    case "pick":
      part(0, 0, 8, 1, "wood");
      part(7, -3, 1, 7, metal);
      part(8, -2, 1, 5, metal);
      part(5, -4, 2, 1, metal);
      part(5, 4, 2, 1, metal);
      break;
    case "hoe":
      part(0, 0, 9, 1, "wood");
      part(8, 0, 1, 4, metal);
      part(7, 3, 1, 1, metal);
      break;
    case "shovel":
      part(0, 0, 7, 1, "wood");
      part(6, -1, 3, 3, metal);
      part(9, 0, 1, 1, metal);
      break;
    case "sword":
      part(0, 0, 2, 1, "wood");
      part(2, -1, 1, 3, "slate.30");
      part(3, 0, 7, 1, metal);
      break;
    case "bow":
      part(-3, 0, 2, 1, "wood");
      part(-1, 1, 2, 1, "wood");
      part(1, 2, 3, 1, "wood");
      part(4, 1, 2, 1, "wood");
      part(6, 0, 2, 1, "wood");
      part(-2, -1, 9, 1, "white");
      break;
    case "rod":
      for (let i = 0; i < 8; i++) part(1 + i, i, 2, 1, "wood");
      part(-6, 8, 14, 1, "white");
      break;
  }
}
