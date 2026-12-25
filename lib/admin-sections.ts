import { isOwnerRole } from "@/lib/roles";

export type AdminSection = { href: string; title: string; text: string; /** What owners and developers find there. */ ownerText?: string; ownerOnly?: true };

/** Everything there is to manage, for the overview under /admin and the menu in the header. */
export const ADMIN_SECTIONS: { title: string; sections: AdminSection[] }[] = [
  {
    title: "Content",
    sections: [
      { href: "/admin/pages", title: "Pages", text: "Create pages, name them, hide or publish them, and write what search engines show." },
      { href: "/admin/nav", title: "Menu", text: "What stands at the top of every page, and in which order." },
      { href: "/admin/posts", title: "News posts", text: "Write a post, or change and delete the ones there are." },
      { href: "/admin/tags", title: "Tags", text: "Rename and recolor the tags of news posts, or delete the ones nobody uses." },
      { href: "/admin/images", title: "Pictures", text: "Everything you uploaded, and where it is used." },
      { href: "/resource", title: "Resource pack", text: "Upload a pack, and copy the lines the Minecraft server needs for it." },
    ],
  },
  {
    title: "The site itself",
    sections: [
      { href: "/admin/settings", title: "Settings", text: "The server address, the icon in the browser tab, and link previews.", ownerText: "The server address, the icon in the browser tab, link previews, backups, and a lock against all changes." },
      { href: "/admin/themes", title: "Themes", text: "Colors of your own, for single pages or for visitors to choose." },
      { href: "/admin/block-types", title: "Own blocks", text: "Design blocks of your own for the page builder. For people who know HTML." },
      { href: "/admin/wiki-assistant", title: "Wiki assistant", text: "Let an AI assistant keep the wiki up to date, with a key that opens nothing else.", ownerOnly: true },
    ],
  },
  {
    title: "Safety",
    sections: [
      { href: "/admin/audit-log", title: "Changes", text: "What was changed, when and by whom. Almost everything can be undone here." },
      { href: "/admin/users", title: "Accounts", text: "Who may sign in, and what they may do.", ownerOnly: true },
      { href: "/account", title: "Your account", text: "Change your password, or sign out." },
    ],
  },
];

export function adminSectionsFor(role: string | null | undefined) {
  const isOwner = isOwnerRole(role);
  return ADMIN_SECTIONS.map(({ title, sections }) => ({
    title,
    sections: sections.filter(({ ownerOnly }) => !ownerOnly || isOwner).map((section) => (isOwner && section.ownerText ? { ...section, text: section.ownerText } : section)),
  }));
}
