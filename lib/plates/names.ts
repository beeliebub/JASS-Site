/**
 * The drawings somebody can choose for a wiki entry, a page header or a facts
 * box. Kept apart from the drawing code, so that a form can offer the names
 * without loading it. The names are stored in the database: a drawing may
 * change, but its name has to stay.
 */
export const PLATE_NAMES = [
  "tunneller",
  "efficacy",
  "telekinesis",
  "shield",
  "sliders",
  "hammer",
  "target",
  "help",
  "travel",
  "gems",
  "market",
  "ranks",
  "quarry",
  "chat",
  "storage",
  "kitchen",
  "potions",
  "island",
  "creatures",
  "casino",
  "workshop",
  "moon",
  "quest",
  "crate",
  "spawn",
  "camp",
  "board",
  "mailbox",
  "border",
] as const;

export type PlateName = (typeof PLATE_NAMES)[number];

/** What each drawing shows, and the subjects it suits. */
export const PLATE_INFO: Record<PlateName, { label: string; suits: string }> = {
  tunneller: { label: "Narrow and wide tunnel", suits: "mining and digging" },
  efficacy: { label: "Hoe and wheat field", suits: "farming, working a whole area at once" },
  telekinesis: { label: "Diamonds flying over a ravine", suits: "drops, picking things up" },
  shield: { label: "House behind a fence", suits: "claims, protection, building" },
  sliders: { label: "Levers and lamps", suits: "menus, settings, permissions" },
  hammer: { label: "Whack an Andrew", suits: "minigames" },
  target: { label: "Target blocks and a skeleton", suits: "fighting, weapons, armor" },
  help: { label: "Lectern and bookshelves", suits: "help, commands, guides" },
  travel: { label: "Nether portal", suits: "homes, warps, teleporting" },
  gems: { label: "Enchanting table", suits: "enchanting, gems, upgrades" },
  market: { label: "Village stall", suits: "money, shops, trading" },
  ranks: { label: "Steps of copper to diamond", suits: "ranks, levels, progress" },
  quarry: { label: "Quarry with rails", suits: "the resource world, gathering" },
  chat: { label: "Players around a campfire", suits: "chat, messages, names, Discord" },
  storage: { label: "Barrels and an open chest", suits: "storage, item filters" },
  kitchen: { label: "Campfire and furnaces", suits: "food and cooking" },
  potions: { label: "Brewing stands and experience orbs", suits: "potions and effects" },
  island: { label: "Skyblock island", suits: "Skyblock" },
  creatures: { label: "Animal pen", suits: "animals, mobs, catching" },
  casino: { label: "Roulette board", suits: "lottery, roulette, cards" },
  workshop: { label: "Anvil and tools", suits: "tools, crafting, recipes" },
  moon: { label: "Zombie at full moon", suits: "world events, time, weather" },
  quest: { label: "Buried treasure", suits: "tasks, hunts, rewards" },
  crate: { label: "Blocks to collect", suits: "random finds, collections" },
  spawn: { label: "Bell and signs", suits: "getting started, links to other pages" },
  camp: { label: "Tree, bed and campfire", suits: "overview pages" },
  board: { label: "Wall of signs and a villager", suits: "rules, announcements" },
  mailbox: { label: "Minecart with a chest", suits: "news, sending things" },
  border: { label: "Tunnel under a fence", suits: "what is not allowed" },
};

export function isPlateName(name: string): name is PlateName {
  return (PLATE_NAMES as readonly string[]).includes(name);
}

/** The drawing a row asks for, or the lectern if there is none of that name anymore. */
export function plateFor(stored: string): PlateName {
  return isPlateName(stored) ? stored : "help";
}

/**
 * The subjects that can be found in the landscape on the front page. Only these can carry a number there.
 * app/styles/plates.css lists them too: there, a number and its line in the key light up together.
 */
export const WORLD_PLACES = [
  "travel", "gems", "market", "quarry", "help", "tunneller", "efficacy", "telekinesis", "shield", "hammer",
  "sliders", "island", "creatures", "spawn", "camp",
] as const satisfies readonly PlateName[];

export type WorldPlace = (typeof WORLD_PLACES)[number];

export function isWorldPlace(name: string): name is WorldPlace {
  return (WORLD_PLACES as readonly string[]).includes(name);
}
