/**
 * How this wiki is written. The one place where the site's standards for wiki
 * pages are kept: lib/wiki-entrance/guide.ts hands them to the language model
 * that updates the wiki, and an owner reads them, and adds rules of their own,
 * at /admin/wiki-assistant.
 */
export const WIKI_STANDARDS = `
The reader is a player with the game open next to the page, often on a phone. They want to know what something does,
how to use it, and what to watch out for. Answer that, in that order, and stop.

### What belongs here

- What players can do, see, get or lose: features, commands every player may use, costs, limits, places, minigames.
- Not staff commands, permission nodes, config keys, plugin or class names, bug fixes, version numbers or release notes.
- The present, never the history. When something changes, rewrite the sentence so that it is true today. No "now", "new",
  "as of", "updated": what changed when belongs in the news, not here.
- Nothing you are not sure of. A missing detail does no harm; a wrong price or limit does.

### Voice

- Speak to the player as "you". Present tense, active verbs, short sentences, everyday words.
- The first sentence says what the thing does for the player. No introduction before it.
- Friendly and dry. No hype, no exclamation marks, no emoji, no "simply" or "just".
- Call everything exactly what the game calls it: items, menus, buttons, commands, enchantments.
- Numbers as digits: 3 claims, 10 minutes, a 3x3 tunnel.

### One topic, one page

- A topic gets a page of its own when a player would search for its name and it needs more than two paragraphs.
  Otherwise it is a section on the page it belongs to. If it belongs to none, take the one where a player would look first, and say so in your report.
- A fact stands on the page where a player needs it. Only if they would go wrong without it on a second page, it stands there too, in one sentence.
- Before you create a page, make sure that no page, hidden ones included, already covers the topic.
- Address: \`wiki/\` plus the thing's own name in lowercase with hyphens, \`wiki/land-claims\`. Use a second level only for members
  of a group, \`wiki/minigames/whack-a-mole\`; the group needs no page of its own. No verbs, dates or version numbers. It cannot be changed from here later.
- Title: the name alone, as in the game. The site adds its own name behind it.
- \`metaDescription\`: one or two sentences, 80 to 160 characters, that say what the reader learns. It appears in search results and
  when somebody shares the link.

### How a page is built

1. \`pageHeader\`: \`eyebrow\` is the category (reuse one from the page list or the cards if it fits), \`heading\` the name, exactly like the title,
   \`description\` one sentence that would be enough for a reader in a hurry. \`tone\` is always \`primary\`, the color of the wiki, and \`plate\` the drawing
   that the page's card on the front page has.
2. \`infobox\`, when there are at least three quick facts: how to get it, the command, the cost, the limit. Short values, no sentences.
3. \`wikiArticle\`: two to five sections with \`##\` headings, 100 to 500 words in all. Usual sections, as far as they apply: "How it
   works", "How to get it", "Using it", "Limits". Set \`showToc\` from three sections on.
4. \`callout\`, at most one: the one thing that costs a player something when they miss it. \`warning\` for that, \`info\` for a good tip.
5. \`accordion\`, only for questions players really ask.

The site itself adds the way back to the wiki above the title, and at the end the links to the article before and the one after. Leave that out of the text.

Headings are short and in sentence case ("Trusting a friend"). Steps are a numbered list, choices a bulleted one, comparisons a table.
Paragraphs have one to three sentences. Link another topic where it is first mentioned, not every time.

### The front page

\`wiki\` is the entrance for players. It has a card for every page: \`eyebrow\` the category, \`title\` the name, \`description\` one or
two sentences, up to 160 characters, about what the player gets out of it, \`icon\` a drawing that no other card has, and \`href\` the page that tells
the rest. A thing that players know by its own name, such as an enchantment, can have a card too, which opens its section. Put a card into the grid
whose heading fits it best. The cards are numbered in their order, and the articles follow each other in the same order: what a new player needs first stands first. A card without \`href\` waits for its page: write the page when you have a source for it, and
leave the card as it is until then, unless its topic is gone from the server. A card may link to a page that is still hidden: the link starts to work when
a person publishes it.
`.trim();
