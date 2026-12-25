import type { PlateName } from "../names";
import type { Scene } from "../scene";
import { gems, potions, storage, workshop } from "./crafts";
import { casino, market, ranks } from "./economy";
import { edge, goodbye } from "./edges";
import { creatures, efficacy, kitchen } from "./farming";
import { hammer, target } from "./games";
import { crate, island, moon, quest, travel } from "./journeys";
import { border, camp, shield, spawn } from "./land";
import { quarry, telekinesis, tunneller } from "./mining";
import { board, emptyMailbox, help, mailbox, sliders } from "./notices";
import { chat } from "./people";
import { world } from "./world";

/** Drawings with a fixed place on the site. Nobody can choose them in a form, so they are not in names.ts. */
export type FixedDrawing = "world" | "edge" | "goodbye" | "emptyMailbox";

export type DrawingName = PlateName | FixedDrawing;

/**
 * How to add a drawing:
 *
 * 1. Give it a name in names.ts, with its label and what it suits. The name is stored in the database, so choose one
 *    that can stay when the picture changes. The type below then asks for a scene of that name.
 * 2. Write the scene next to its relatives in this folder. `meadow(9, 9, 8)` is a piece of land nine blocks wide and
 *    deep, with room for six blocks above it, and everything on it stands at the height `LAND`. Fill it with boxes,
 *    measured in small cubes (six to a block), and with what is already in ../parts: people, houses, trees, a goose.
 * 3. Look at it 170 px wide first. If the subject can't be named at once, make it bigger and leave something out.
 *
 * What keeps them one set: one subject and one point for each, a warden for scale, a third of the grass left empty,
 * the inks from ../inks. Things in the front hide what is up to their own height behind them, and only the tops, the
 * left (z) and the right (x) faces can be seen. Nothing may copy the textures, creatures or items of the game.
 */
export const SCENES: Record<DrawingName, Scene> = {
  tunneller, efficacy, telekinesis, shield, sliders, hammer, target, help,
  travel, gems, market, ranks, quarry, chat, storage, kitchen, potions, island, creatures, casino, workshop, moon, quest, crate,
  spawn, camp, board, mailbox, border,
  world, edge, goodbye, emptyMailbox,
};
