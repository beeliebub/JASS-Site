import type { z } from "zod";
import type { BlockType } from "@/lib/block-types";
import type { PlateName } from "@/lib/plates/names";
import { siteConfig } from "@/lib/site-config";
import type { blockDataSchemas } from "@/lib/validation/blocks";

/**
 * What a new site begins with (prisma/seed.ts). It is written once, into an
 * empty database. From then on the texts belong to the people who run the
 * site, and a change here only reaches sites that are set up later.
 *
 * Only what is true for the server stands here: players try the commands.
 */

type Rule = { title: string; description: string };
type RuleSection = { title: string; description?: string; rules: Rule[] };
type Card = { eyebrow: string; title: string; description: string; icon: PlateName; href?: string };
type Post = { slug: string; tag: string; title: string; excerpt: string; body?: string };

type BlockOf<Type extends BlockType> = { type: Type; data: z.input<(typeof blockDataSchemas)[Type]> };
/** A block with its settings and, where it has any, the rows that belong to it. */
export type StarterBlock =
  | (BlockOf<"ruleList"> & { sections: RuleSection[] })
  | (BlockOf<"featureGrid"> & { cards: Card[] })
  | (BlockOf<"postList"> & { posts: Post[] })
  | { [Type in Exclude<BlockType, "ruleList" | "featureGrid" | "postList">]: BlockOf<Type> }[Exclude<BlockType, "ruleList" | "featureGrid" | "postList">];

export type StarterPage = {
  slug: string;
  title: string;
  /** For search engines and link previews. The front page has none of its own, so that the text under Admin > Settings applies to it. */
  metaDescription?: string;
  /** In the menu, and impossible to delete. */
  fixed?: boolean;
  blocks: StarterBlock[];
};

const { name } = siteConfig;

const lines = (...items: string[]) => items.join("\n");

/** Tags for the news, with their colors. */
export const STARTER_TAGS = { News: "#1f6fb2", Update: "#2f8f4e", Event: "#e0a100", Maintenance: "#8a5a2b" } satisfies Record<string, string>;

const home: StarterPage = {
  slug: "home",
  title: "Home",
  fixed: true,
  blocks: [
    { type: "hero", data: {} },
    {
      type: "ruleList",
      data: { layout: "steps" },
      sections: [
        {
          title: "How to join",
          rules: [
            { title: "Copy the address", description: "It stands at the top of this page, with a button that copies it." },
            { title: "Open Minecraft", description: "You need the Java Edition, on a computer. Choose Multiplayer, then Add Server." },
            { title: "Paste it and join", description: "It goes into the field Server Address. Stuck? Type `/help` in the game." },
          ],
        },
      ],
    },
    {
      type: "linkGrid",
      data: {
        plate: "spawn",
        links: [
          { href: "/rules", title: "Rules", description: "What keeps the server fair and the community worth sticking around for." },
          { href: "/wiki", title: "Wiki", description: "Gems, claims, money and minigames: how they work, and the commands you need." },
          { href: "/news", title: "News", description: "Patch notes, event announcements, and updates from the team." },
        ],
      },
    },
    { type: "postDisplay", data: { tagIds: null, limit: 3, heading: "News", plate: "mailbox" } },
  ],
};

const rules: StarterPage = {
  slug: "rules",
  title: "Rules",
  metaDescription: `The rules of ${name}: how we treat each other, what claims protect, and what counts as cheating.`,
  fixed: true,
  blocks: [
    {
      type: "pageHeader",
      data: {
        eyebrow: "Server Rules",
        heading: `Playing on ${name}`,
        description:
          "Short version: don't ruin the game for anyone else. These rules keep the world fair for everyone building, exploring, and fighting on the server. They apply in-game and on Discord.",
        tone: "neutral",
        plate: "board",
      },
    },
    {
      type: "callout",
      data: {
        variant: "warning",
        body: "Read carefully. Not knowing a rule doesn't excuse breaking it. Punishments for cheating or griefing are usually immediate and permanent — there's no warning shot for those.",
      },
    },
    {
      type: "ruleList",
      data: {},
      sections: [
        {
          title: "Conduct",
          description: "How we expect people to treat each other, in-game and on Discord.",
          rules: [
            {
              title: "Be respectful",
              description: "No harassment, hate speech, or targeted insults in any chat channel, in-game or on Discord. Disagreements happen — keep them civil.",
            },
            {
              title: "Keep chat clean",
              description: "No spam, excessive caps, unsolicited pings, or flooding the chat. If people are asking you to stop, that's your cue to stop.",
            },
            {
              title: "No unsolicited advertising",
              description: "Don't promote other servers, Discords, or external links without staff permission. This includes DMing other players to advertise.",
            },
            {
              title: "Keep it appropriate",
              description: "Usernames, skins, and builds should be suitable for a general audience. Staff may ask you to change anything that isn't.",
            },
          ],
        },
        {
          title: "Building & Claims",
          description: "Your work should still be there tomorrow, and so should everybody else's.",
          rules: [
            {
              title: "Claim what matters to you",
              description: "A claim protects your land by the chunk: only people you trust can build there or open your chests.",
            },
            {
              title: "Respect claim boundaries",
              description: "Don't attempt to bypass, glitch, or dig around another player's protection to reach blocks or chests inside it. Ask the owner first.",
            },
            {
              title: "No griefing or stealing in unclaimed areas",
              description: "Not claimed doesn't mean free to take. Leave other people's builds and chests alone, finished or not.",
            },
            {
              title: "Report protection bugs, don't abuse them",
              description: "Found a way around someone's claim? Tell staff. Using a protection exploit to access another player's base is treated the same as griefing.",
            },
          ],
        },
        {
          title: "Fair Play",
          description: "The same rules for everyone.",
          rules: [
            {
              title: "No cheat clients or X-ray",
              description: "Hacked clients, X-ray texture packs, autoclickers, and any other client-side advantage are bannable on first offense, no warning.",
            },
            {
              title: "No exploiting bugs or dupes",
              description: "If you find a duplication glitch or a way to break the economy or custom enchants, report it privately to staff instead of using or sharing it.",
            },
            { title: "PvP requires consent", description: "Don't attack players who haven't agreed to a fight. A simple check in chat before swinging goes a long way." },
            {
              title: "Staff decisions are final",
              description: "If you disagree with a punishment or ruling, don't argue it out in public chat. Talk to a staff member in private.",
            },
          ],
        },
      ],
    },
    {
      type: "richText",
      data: { markdown: "Do you think a punishment was a mistake? Tell a staff member what happened, and somebody will look at it again." },
    },
  ],
};

const wiki: StarterPage = {
  slug: "wiki",
  title: "Wiki",
  metaDescription: `How ${name} differs from normal survival, and the commands you need: homes, gems, money, the resource world and more.`,
  fixed: true,
  blocks: [
    {
      type: "pageHeader",
      data: { heading: "Wiki", description: `How ${name} differs from normal survival, and the commands you need.`, tone: "primary", plate: "camp" },
    },
    {
      type: "featureGrid",
      data: { heading: "Start here" },
      cards: [
        {
          eyebrow: "Travel",
          title: "Getting around",
          description: "Set homes, visit friends, and get back to where you died with `/back`.",
          icon: "travel",
          href: "/wiki/getting-around",
        },
        {
          eyebrow: "Gear",
          title: "Enchanting and gems",
          description: "The enchanting table gives you gems. With `/augment` you decide which gem goes into which tool.",
          icon: "gems",
          href: "/wiki/enchanting",
        },
        {
          eyebrow: "Money",
          title: "Money and ranks",
          description: "You get money in the game for coming back every day. `/rankup` spends it on the next rank.",
          icon: "market",
          href: "/wiki/money-and-ranks",
        },
        {
          eyebrow: "World",
          title: "The resource world",
          description: "`/resource` takes you to a separate world for gathering, with a task for everyone and rewards for finishing it.",
          icon: "quarry",
          href: "/wiki/resource-world",
        },
        {
          eyebrow: "Commands",
          title: "Help and chat",
          description: "Look up any command with `/help`, and write to one player with `/msg`.",
          icon: "help",
          href: "/wiki/help-and-chat",
        },
      ],
    },
    {
      type: "featureGrid",
      data: { heading: `Made for ${name}` },
      cards: [
        {
          eyebrow: "Enchantment",
          title: "Tunneller",
          description: "Mines a whole layer in the direction you dig, 3x3 at first. Every extra block costs durability.",
          icon: "tunneller",
          href: "/wiki/enchanting#enchantments-of-our-own",
        },
        {
          eyebrow: "Enchantment",
          title: "Efficacy",
          description: "One right-click works a whole area: paths, farmland or stripped logs.",
          icon: "efficacy",
          href: "/wiki/enchanting#enchantments-of-our-own",
        },
        {
          eyebrow: "Enchantment",
          title: "Telekinesis",
          description: "What you mine and the mobs you kill go straight into your inventory, XP included. If it's full, they drop on the ground.",
          icon: "telekinesis",
          href: "/wiki/enchanting#enchantments-of-our-own",
        },
        {
          eyebrow: "Protection",
          title: "Land claims",
          description: "A claim protects your land by the chunk. Only people you trust can build there or open your chests, and `/region gui` shows who may do what.",
          icon: "shield",
          href: "/wiki/claiming-land",
        },
        {
          eyebrow: "Minigame",
          title: "Whack an Andrew",
          description: "Hit the Andrews that pop up before the time runs out. Staff start each round.",
          icon: "hammer",
        },
      ],
    },
    { type: "wikiIndex", data: { heading: "All pages", prefix: "wiki" } },
  ],
};

const news: StarterPage = {
  slug: "news",
  title: "News",
  metaDescription: `What's new on ${name}: updates to the server, events to join, and when it is down for maintenance.`,
  fixed: true,
  blocks: [
    {
      type: "pageHeader",
      data: { eyebrow: "Dispatch log", heading: "News & Announcements", description: `What's new on ${name}: updates, events, and when the server is down. Newest first.`, tone: "info", plate: "mailbox" },
    },
    {
      type: "postList",
      data: {},
      posts: [
        {
          slug: "welcome",
          tag: "Update",
          title: `Welcome to ${name}`,
          excerpt: "The website is open. Here is how to join, and where to find the rules and the commands.",
          body: [
            "## How to join",
            lines(
              "1. Copy the server address. It stands at the top of the [front page](/) and at the end of every page.",
              "2. Open Minecraft, the Java Edition on a computer. Choose **Multiplayer**, then **Add Server**.",
              "3. Paste the address into **Server Address**, and join.",
            ),
            "## Before you play",
            "Read the [rules](/rules). They apply in the game and on Discord.",
            "## When you are stuck",
            "The [wiki](/wiki) explains what is different here. In the game, `/help` opens a menu with every command there is.",
          ].join("\n\n"),
        },
      ],
    },
  ],
};

/** An article of the wiki, as every one of them is built: header, facts, text. */
function article(page: Pick<StarterPage, "slug" | "title" | "metaDescription"> & {
  /** The words on its card, repeated in the header. */
  card: Pick<Card, "eyebrow" | "icon">;
  intro: string;
  facts: Record<string, string>;
  /** Headings, paragraphs and lists, one after the other. */
  text: string[];
  notice?: string;
}): StarterPage {
  const { card, intro, facts, text, notice, ...rest } = page;
  return {
    ...rest,
    blocks: [
      { type: "pageHeader", data: { eyebrow: card.eyebrow, heading: page.title, description: intro, tone: "primary", plate: card.icon } },
      { type: "infobox", data: { title: "At a glance", rows: Object.entries(facts).map(([label, value]) => ({ label, value })) } },
      { type: "wikiArticle", data: { markdown: text.join("\n\n"), showToc: true } },
      ...(notice ? [{ type: "callout" as const, data: { variant: "info" as const, body: notice } }] : []),
    ],
  };
}

const articles: StarterPage[] = [
  article({
    slug: "wiki/getting-around",
    title: "Getting around",
    metaDescription: `All travel commands on ${name}: spawn, homes, warps, going back to where you died, and visiting a friend.`,
    card: { eyebrow: "Travel", icon: "travel" },
    intro: "Set homes, visit friends, and get back to where you died.",
    facts: { Spawn: "`/spawn`", "Save a home": "`/sethome`", "Go home": "`/home`", "Go back": "`/back`", "Visit a friend": "`/tpa <player>`" },
    text: [
      "## Spawn and warps",
      lines("- `/spawn` takes you to spawn.", "- `/warps` shows the places everyone can travel to. `/warp <name>` takes you to one of them."),
      "## Homes",
      lines(
        "- `/sethome` saves the spot you are standing on, and `/home` brings you back to it.",
        "- With names you can keep several: `/sethome farm`, then `/home farm`.",
        "- `/homes` lists your homes. `/delhome farm` removes one.",
      ),
      "## Back to where you were",
      "`/back` returns you to where you were before you teleported. If you died, it takes you to the place where that happened.",
      "## Visiting a friend",
      lines("1. `/tpa Alex` asks Alex if you may come. `/tpahere Alex` asks Alex to come to you.", "2. Alex answers with `/tpaccept` or `/tpdeny`, or clicks one of the buttons in chat."),
      "A request runs out after a short while. If nobody answered in time, ask again.",
    ],
  }),
  article({
    slug: "wiki/enchanting",
    title: "Enchanting and gems",
    metaDescription: `How enchanting works on ${name}: getting gems, putting them into your gear, and the enchantments made for this server.`,
    card: { eyebrow: "Gear", icon: "gems" },
    intro: "The enchanting table gives you gems, and you decide which gem goes into which tool.",
    facts: { "Gems and slots": "`/augment`", "Name an item": "`/rename <name>`", Anvils: "Disabled", Grindstones: "Disabled" },
    text: [
      "## Getting gems",
      "Use the enchanting table as always. You get gems instead of an enchanted item. Enchanted books turn into gems too.",
      "## Putting a gem into your gear",
      lines(
        "1. Hold the tool, weapon or piece of armor and type `/augment`.",
        "2. Unlock a slot. That costs levels. Tools you craft yourself start with one free slot.",
        "3. Put the gem in, in the same menu or by right-clicking it.",
      ),
      "You can switch a gem off again, but its slot stays taken.",
      "## Enchantments of our own",
      lines(
        "- **Tunneller** mines a whole layer. It leaves out blocks in claims where you may not build.",
        "- **Efficacy** makes paths, farmland or stripped logs over a whole area.",
        "- **Telekinesis** puts what you mine, and the drops of mobs you kill, into your inventory while the item is in your main hand.",
        "- **Lumberjack** fells whole trees.",
        "- **Smelter** turns raw iron, copper and gold into ingots.",
        "- **Replant** plants grown crops again after you harvest them.",
        "- **Numismatic** turns XP into money.",
      ),
      "With Tunneller and Efficacy, sneak and right-click to change the size of the area.",
      "## Naming items",
      "Anvils are disabled, so there is a command for it: hold the item and type `/rename <name>`. It's free.",
    ],
  }),
  article({
    slug: "wiki/money-and-ranks",
    title: "Money and ranks",
    metaDescription: `How to earn money on ${name}, see or hide your balance, buy the next rank, and take part in the lottery.`,
    card: { eyebrow: "Money", icon: "market" },
    intro: "You get money in the game for coming back every day, and you spend it on ranks.",
    facts: { "Your money": "`/balance`", "All ranks": "`/ranks`", "Buy the next rank": "`/rankup`", Lottery: "`/lottery info`" },
    text: [
      "## Daily money",
      "You get money for joining, once every 24 hours. Come back before 48 hours are over and you get more each time, up to the seventh. Second accounts don't get any.",
      "## Your balance",
      lines("- `/balance` shows how much money you have.", "- Others can see it in the player list. `/balance hide` hides it there."),
      "## Ranks",
      lines("- `/ranks` shows all ranks and what they cost.", "- `/rankup` buys the next one. It stands in front of your name in the player list."),
      "## Lottery",
      "Whoever loses money in a casino game gets an entry for the lottery. `/lottery info` shows the current one, `/lottery entries` who is in it.",
    ],
  }),
  article({
    slug: "wiki/resource-world",
    title: "The resource world",
    metaDescription: `The resource world of ${name}: how to get there and back, what you can bring, and how the Resource Hunt works.`,
    card: { eyebrow: "World", icon: "quarry" },
    intro: "A separate world for gathering, with a task for everyone and rewards for finishing it.",
    facts: { "Get there": "`/resource`", "Get back": "`/spawn`", "Collect rewards": "`/reward claim`", "Change your task": "`/reroll`", Homes: "Not possible there", "Ender chests": "Don't work there" },
    text: [
      "## Getting there",
      "`/resource` takes you to the resource world. You can bring only certain items. If something has to stay behind, the game tells you what.",
      "## Getting back",
      "`/spawn` brings you out. If you log out in the resource world, you start in the main world next time.",
      "## Resource Hunt",
      "Everyone has a task of their own, shown in the bar at the top of the screen. It has several steps, and every step you finish earns a reward. Collect it with `/reward claim`.",
      "Don't like your task? `/reroll` gives you another one. The first time is free, then it costs a Resource Rupee. Once you have finished the first step, your task stays.",
    ],
    notice: "Keep your base in the main world. The resource world is only for gathering: you can't set a home there, and ender chests don't open.",
  }),
  article({
    slug: "wiki/help-and-chat",
    title: "Help and chat",
    metaDescription: `Where to look up commands on ${name}, how to write to one player, and how to change your nickname.`,
    card: { eyebrow: "Commands", icon: "help" },
    intro: "Where to look up any command, and how to write to one player instead of everybody.",
    facts: { "All commands": "`/help`", "Private message": "`/msg <player> <text>`", "Who is online": "`/list`", Nickname: "`/nick <name>`", Away: "`/afk`" },
    text: [
      "## Finding a command",
      lines("- `/help` opens a menu with everything there is.", "- Add `help` to a command to see how it works, for example `/home help`."),
      "## Talking to others",
      lines(
        "- `/msg Alex hello` writes to Alex only. `/r` answers the last message you got.",
        "- `/list` shows who is online.",
        "- `/nick Builder` makes Builder your nickname. `/nick off` removes it.",
      ),
      "## Good to know",
      lines(
        "- `/afk` marks you as away. The others can then sleep through the night without you.",
        "- `/itemfilter` decides which items you pick up. `/itemfilter help` explains it.",
      ),
    ],
  }),
  article({
    slug: "wiki/claiming-land",
    title: "Claiming land",
    metaDescription: `How to claim land on ${name}, what it costs, how to let friends build there, and how to give a claim up again.`,
    card: { eyebrow: "Protection", icon: "shield" },
    intro: "A claim protects your land by the chunk: only people you trust can build there or open your chests.",
    facts: { "Selection tool": "`/region wand`", Claim: "`/region claim <name>`", "Who may do what": "`/region gui`", "Give it up": "`/region unclaim <name>`", Price: "From 10 Resource Rupees" },
    text: [
      "## Making a claim",
      lines(
        "1. `/region wand` gives you the selection tool.",
        "2. Click one corner of your land with the left mouse button and the opposite one with the right. An outline shows what you have selected.",
        "3. `/region claim base` claims it under the name \"base\".",
      ),
      "Claims always cover whole chunks. You pay with Resource Rupees from your inventory: 10 for the first chunk, and a little less for each further one in the same claim.",
      "## Letting friends in",
      lines("- `/region addmember base Alex` lets Alex build there. `/region removemember base Alex` ends that.", "- `/region gui` opens a menu for who may do what. Stand on your land when you type it."),
      "## Giving land up",
      "`/region unclaim base` gives the land up, and you get back what you paid. From then on nothing there is protected.",
    ],
  }),
];

/** The first four are in the menu, in this order. */
export const STARTER_PAGES: StarterPage[] = [home, rules, wiki, news, ...articles];
