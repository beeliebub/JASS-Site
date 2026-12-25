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
  tunneller: { label: "Wide tunnel", suits: "mining and digging" },
  efficacy: { label: "Two hoes", suits: "farming, working a whole area at once" },
  telekinesis: { label: "Flying drops", suits: "drops, picking things up" },
  shield: { label: "Claimed land", suits: "claims, protection, building" },
  sliders: { label: "Board with switches", suits: "menus, settings, permissions" },
  hammer: { label: "Whack an Andrew", suits: "minigames" },
  target: { label: "Archery target", suits: "fighting, weapons, armor" },
  help: { label: "Open book", suits: "help, commands, guides" },
  travel: { label: "Two doors", suits: "homes, warps, teleporting" },
  gems: { label: "Pick with gems", suits: "enchanting, gems, upgrades" },
  market: { label: "Market stall", suits: "money, shops, trading" },
  ranks: { label: "Steps with a flag", suits: "ranks, levels, progress" },
  quarry: { label: "Gate to a quarry", suits: "the resource world, gathering" },
  chat: { label: "Two speech bubbles", suits: "chat, messages, names, Discord" },
  storage: { label: "Shelf and open chest", suits: "storage, item filters" },
  kitchen: { label: "Pot over a fire", suits: "food and cooking" },
  potions: { label: "Shelf of bottles", suits: "potions and effects" },
  island: { label: "Floating island", suits: "Skyblock" },
  creatures: { label: "Animal pen", suits: "animals, mobs, catching" },
  casino: { label: "Roulette wheel", suits: "lottery, roulette, cards" },
  workshop: { label: "Workshop", suits: "tools, crafting, recipes" },
  moon: { label: "Moon being painted", suits: "world events, time, weather" },
  quest: { label: "Treasure hunt", suits: "tasks, hunts, rewards" },
  crate: { label: "Mystery crate", suits: "random finds, collections" },
  spawn: { label: "Signpost", suits: "getting started, links to other pages" },
  camp: { label: "Camp", suits: "overview pages" },
  board: { label: "Notice board", suits: "rules, announcements" },
  mailbox: { label: "Mailbox", suits: "news, sending things" },
  border: { label: "Tunnel under a claim", suits: "what is not allowed" },
};

export function isPlateName(name: string): name is PlateName {
  return (PLATE_NAMES as readonly string[]).includes(name);
}

/** The drawing a row asks for, or the open book if there is none of that name anymore. */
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
