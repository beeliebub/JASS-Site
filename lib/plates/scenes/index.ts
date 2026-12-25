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
 * 2. Write the scene next to its relatives in this folder. `meadow(7, 7, 6)` is a piece of land seven blocks wide and
 *    deep, with room for four blocks above it, and everything on it stands at the height `LAND`. Fill it with the
 *    blocks, items, players and creatures in ../parts, measured in small cubes (eight to a block).
 * 3. Look at it 170 px wide first. If the subject can't be named at once, make it bigger and leave something out.
 *
 * Everything in a drawing exists in Minecraft or on the server, with the shape, the size and the colors it has there.
 * What keeps them one set: one subject for each, a player for scale, some of the grass left empty, the
 * inks from ../inks. Things in the front hide what is up to their own height behind them, and only the tops, the left
 * (z) and the right (x) faces can be seen.
 */
export const SCENES: Record<DrawingName, Scene> = {
  tunneller, efficacy, telekinesis, shield, sliders, hammer, target, help,
  travel, gems, market, ranks, quarry, chat, storage, kitchen, potions, island, creatures, casino, workshop, moon, quest, crate,
  spawn, camp, board, mailbox, border,
  world, edge, goodbye, emptyMailbox,
};
