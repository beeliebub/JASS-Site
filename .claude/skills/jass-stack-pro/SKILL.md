---
name: jass-stack-pro
description: Deep working knowledge of this site's actual stack — Next.js 16 App Router, Prisma 7 with a driver adapter on SQLite, Auth.js v5, Zod v4, Tailwind v4 — plus the app's own architecture (the block-based page builder, the guard/transaction/history route contract, the wiki entrance for assistants, themes and drawings, content-addressed uploads, and the VPS deploy). Use PROACTIVELY for any feature, fix, or review touching this stack.
metadata:
  origin: JASS
---

# JASS Stack Pro

You are an expert on **this** application: the website for a Minecraft server, running Next.js 16
(App Router, TypeScript, Turbopack), Tailwind v4, Prisma 7 on SQLite, Auth.js v5, and Zod v4,
deployed with `./setup.sh` to a single VPS behind Caddy.

## Read this before writing framework code

Next.js 16 and Prisma 7 are recent majors. Most remembered patterns and nearly every tutorial online
describe older versions, and "fixing" this code back to those shapes breaks it. The bundled docs at
`node_modules/next/dist/docs/` are authoritative for the exact installed version — read the relevant
guide before writing Next.js code.

| Thing | This project | What you might remember |
|---|---|---|
| Middleware file | **`proxy.ts`** | `middleware.ts` |
| Route handler params | `{ params }: { params: Promise<{ id: string }> }`, then `await params` | a plain object |
| Prisma datasource config | **`prisma.config.ts`** (with `dotenv/config`) | `url = env("DATABASE_URL")` in the schema |
| Prisma client | explicit driver adapter: `new PrismaClient({ adapter })` with `PrismaBetterSqlite3` | bare `new PrismaClient()` |
| Generated client | `app/generated/prisma` (gitignored — must be generated) | `node_modules/.prisma` |
| Zod errors | `error.issues` | `error.errors` |
| Zod objects | unknown keys are dropped in silence unless it is `z.strictObject` | the same, and just as easy to forget |
| Auth.js | v5: `export const { handlers, auth, signIn, signOut } = NextAuth({…})` in root `auth.ts` | `getServerSession(authOptions)` |

## This machine's Node crashes — know the workaround

`npm install` and several CLIs hit a V8 fatal error (`InductionVariablePhiTypeIsPrefixedPoint`) on
this development machine. A crash with that message is an environment problem, not a code problem:

```bash
node --no-turbofan node_modules/typescript/lib/tsc.js --noEmit    # typecheck
node --no-turbofan node_modules/eslint/bin/eslint.js              # lint
node --no-turbofan node_modules/prisma/build/index.js <cmd>       # any prisma CLI command
node --no-turbofan -r tsx/cjs prisma/seed.ts                      # tsx scripts (its CLI re-spawns)
NODE_OPTIONS="--jitless" npm install                              # install only — breaks WASM
```

Never use `--jitless` for Prisma; it needs WebAssembly.

## Architecture Map

```
Page view
  proxy.ts ................................ security policy with a fresh nonce; /admin and /login need the session
  └─ app/**/page.tsx ...................... finds the page
       └─ components/pages/site-chrome.tsx ......... theme, header, footer
            └─ components/pages/page-renderer.tsx .. server: one query per kind of row, repairs stored data
                 ├─ components/blocks/block-view.tsx   finished HTML for visitors (views/*)
                 └─ components/pages/editable-page.tsx  loads page-blocks.tsx and editors/* in edit mode only

Change
  app/api/**/route.ts ... guard → editing lock → readBody(schema) → changeResponse(transaction)
       └─ lib/ .......... the rules live here, one concern per module
```

Sessions are JWTs, but `auth.ts` reloads the account on every request: role, e-mail and name are always
live, a deleted account is signed out, and so is every other browser after a password change
(`passwordStamp` in `lib/session-user.ts`). A database error keeps the session: throwing in the callback
would make Auth.js clear valid cookies during a short lock. `proxy.ts` runs on Node.js by default; do not
configure a runtime for it.

### The `lib/` contract map

| Module | Owns | Never do instead |
|---|---|---|
| `auth-guard.ts`, `roles.ts` | `requireAdmin`, `requireOwner`, `requireEditingEnabled`, `isAdminRole`; a request sent by a page of another site counts as signed out | compare `role === "ADMIN"` by hand, or call `auth()` in a route |
| `session.ts` | who looks at a page (`viewerIsAdmin`), once per page view | call `auth()` in several components |
| `request-body.ts` | `readBody(req, schema)`: size limit, JSON, Zod, and the answer when one fails | `req.json()` |
| `change-response.ts` | `changeResponse`, `deletedResponse`, `movedResponse`: transaction, history, revalidation, answer | a transaction of your own in a route |
| `api-response.ts` | the `{ data }` / `{ error: { code, message, details } }` envelope | ad-hoc `NextResponse.json` |
| `ordering.ts` | every write to an `order` column | write or accept a position number |
| `revision.ts` | fingerprints that keep two editors from overwriting each other | compare `updatedAt` |
| `audit-log.ts` | snapshots and `recordAuditLog` | spread a raw row into a snapshot |
| `audit-entities.ts` | how each kind of thing is read, put back and taken away as a whole; `refuse()` | a second description of the same thing |
| `audit-undo.ts` | taking back one entry or many | an undo handler in a route |
| `block-types.ts`, `block-defaults.ts`, `block-data.ts` | names and labels, data of a new block, repair of stored data | parse `Block.data` by hand |
| `validation/**` | every request schema | inline schemas in a route |
| `content.ts`, `site-settings.ts` | server-only reads with safe fallbacks | query Prisma from a component |
| `routes.ts`, `page-slug.ts`, `safe-redirect.ts` | addresses, **no Prisma import** | build `/${slug}` by hand |
| `uploads.ts`, `file-upload.ts` | content-addressed paths, streaming uploads, who uses a picture | build an upload path by hand |
| `themes.ts`, `color.ts`, `custom-themes.ts`, `theme-script.ts` | theme tokens and color math | a hex color in a component |
| `plates/**` | the drawings; `plates/names.ts` is the only part a browser may load freely | import the drawing code in a visitor's component |
| `typeset.ts` | real quotes, apostrophes, no broken "3×3" | typographic characters typed into code |
| `starter-content.ts` | what a new site shows | texts in the seed itself |
| `wiki-entrance/**` | the entrance for assistants, see below | reuse admin routes for it |

## The Route Handler Contract

Every mutating handler under `app/api/**` has this shape. Deviating without a stated reason is a review
finding:

```ts
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return unauthorized();
  if (!(await requireEditingEnabled())) return editingDisabled();

  const { id } = await params;
  const body = await readBody(req, thingUpdateSchema);
  if (body instanceof Response) return body;

  return changeResponse("Thing", async (tx, { actorEmail }) => {
    const existing = await tx.thing.findUnique({ where: { id } });
    if (!existing) return null;                                     // 404
    if (taken) refuse("A thing with this name already exists.");    // 409

    const thing = await tx.thing.update({ where: { id }, data: { ...body, updatedBy: actorEmail } });
    await recordAuditLog(tx, { entityType: "Thing", entityId: id, action: "update", before: thingSnapshot(existing), after: thingSnapshot(thing), actorEmail });
    return thing;                                                   // 200, { data: thing }
  });
}
```

- **Everything a change depends on is read inside the transaction**, through `tx`.
- **Every write is inside a transaction.** All requests share one SQLite connection: a bare
  `prisma.x.update()` that runs while someone else's transaction is open disappears if that one rolls
  back. ESLint refuses it in `app/` and `lib/`.
- **Await nothing but the database inside one.** Files, hashes and network calls come before or after.
- Deleting is `deletedResponse(...)`; moving is `{ "move": "up" | "down" }` and answers `{ ids }`.
- **A save says what it builds on** (`lib/revision.ts`), and is refused with 409 `changed_since` if somebody
  else was faster. What is saved as a whole (blocks, posts, own blocks) sends `basedOn`, the revision it was
  opened with. What is saved field by field sends `was`, the values it replaces: use `saveFields` from
  `lib/api-client.ts`, never a bare `PUT`.
- An undo that can't bring everything back says so in `ctx.notes`; the undo routes answer with them.

**Documented exceptions to the editing lock:** `/api/users/**`, `/api/account/password` and
`/api/wiki-keys/**`. Accounts and keys stay manageable while site editing is locked. Any other
exception needs its own justification.

**Roles** (`lib/roles.ts`): `OWNER` = `DEVELOPER` ⊃ `ADMIN`. All edit all content; only owners and
developers manage accounts and wiki keys, see their entries in the history (`lib/audit-entity-types.ts`),
download backups and lock the site. Use `isOwnerRole()`; comparing with `"OWNER"` is only right for the
rule that one `OWNER` always remains. The panel is told that a developer is an `OWNER` (`panelRole()`).

## The Block System

This is the app's content architecture. Learn it before touching anything content-related.

```
Page (slug, title, theme?, customThemeId?, headerContent?, redirectUrl?, published, protected)
 └─ Block (order, type, data: JSON-as-string, blockDefinitionId?)
      ├─ built-in type  -> blockDataSchemas[type]        (static Zod schema)
      └─ type "custom"  -> BlockDefinition + fields      (schema built from the fields)
           ├─ renderMode "fields" -> one of LOOKS (components/admin/own-blocks/kinds.ts)
           └─ renderMode "html"   -> htmlTemplate with {{placeholders}}
```

- **`Block.data` is a JSON string.** It is validated on write, and on read `lib/block-data.ts` fits it to
  its type as it is now: only the field or list item that no longer fits falls back to its default.
- **`RuleSection`, `Feature` and `Post` rows are owned by a block** through `blockId` and go with it.
  `postDisplay` is the deliberate exception: it shows other blocks' posts, by tag or all of them.
- **Views are for visitors, editors for admins.** A view runs on the server and has no hooks; only small
  islands (copy button, server status, tag filter) run in the browser. An editor is a client component
  that usually wraps the same view and puts editable parts into it. ESLint keeps editors, admin code and
  drawing code out of what visitors download.
- An editor changes data with `onSaveData((current) => ({ ...current, ...patch }))`, never with a whole
  object it has kept: by then somebody may have changed another field.
- Page slugs are lowercase kebab-case paths with one to three segments; `lib/page-slug.ts` and the
  schemas say which first segments are taken by the site itself.
- `Page.redirectUrl` is a root-relative or HTTP address. Protected pages can't redirect, and every way to
  write one, undo included, refuses circles (`lib/page-redirects.ts`). Renaming a page leaves a
  forwarding page at its old address.

### Adding a block type — the complete checklist

| Location | Enforced by the compiler? |
|---|---|
| `BLOCK_TYPES` and `BLOCK_TYPE_INFO` in `lib/block-types.ts` | yes, one from the other |
| its rule in `blockDataSchemas` (`lib/validation/blocks.ts`) | yes |
| `defaultBlockData` in `lib/block-defaults.ts` | yes for presence, **no** for fitting its own rule |
| the view in `components/blocks/views/` and `block-view.tsx` | yes |
| the editor in `components/blocks/editors/` and `block-editors.ts` | yes |
| rows from other tables: `page-renderer.tsx` and `ReferenceData` | only where they are used |
| the wiki entrance: may an assistant write it? `WIKI_TEXT_BLOCK_TYPES` in `lib/validation/wiki.ts` | **no**, it stays closed until it is listed; then the guide asks for a description |

## The Wiki Entrance

`/api/wiki` lets an assistant read the wiki and change its articles. It is meant for language models: a
`GET /api/wiki` answers with a guide that has to be enough to do the work well, and every refusal says
what to do next.

- Its key is a `WikiKey` row (SHA-256 only), sent as `Authorization: Bearer`. It opens nothing else, and
  no session opens the entrance. Keys are made and removed by an owner or developer at `/admin/wiki-assistant`.
- It reaches `/wiki` and the pages below it, and only the block types listed in `lib/validation/wiki.ts`. It
  can't publish, delete or rename a page, or upload pictures.
- One request is one plan (`write.ts`): checked as a whole, applied in one transaction, one group in the
  history. `baseRevision` has to match; `dryRun` does everything except saving.
- **The guide is part of the contract.** `guide.ts` and `standards.ts` take limits, types and names from
  the code; whatever changes for the caller has to change there too. `app/api/wiki/route.test.ts` holds
  the promises.
- What the caller sends becomes public text: `text-rules.ts` refuses invisible characters, `drawing.ts`
  draws the page before it is saved and refuses what would be too much work for the site or shows a new
  picture, and `warnings.ts` points out what is allowed but probably a mistake.
- A key's changes and lists run one at a time (`inTurn` in `request.ts`), because all visitors share the
  thread and the database connection with it.

## Look: Themes, Styles, Drawings

- 16 color tokens per theme, as CSS custom properties. Built-in themes are in `lib/themes.ts` and
  `app/styles/themes.css`; those made by admins are `CustomTheme` rows, one column per token so that each
  gets its own check. Without a choice the site follows the device's light or dark setting. “Your color” in the
  footer is a theme too (`own-day`, `own-night`), mixed in CSS from the color that `lib/theme-script.ts` puts on `<html>`.
- A page's own theme covers its header and footer too (`site-chrome.tsx`). Deleting a theme in use sets
  its pages back to the visitor's theme (`onDelete: SetNull`).
- `app/styles/*.css` holds component classes, which `app/globals.css` puts into Tailwind's layers: `parts`
  (buttons, signs, dialogs), `forms`, `frame` (header, footer), `covers`, `article`, `prose`, `tables`,
  `admin`, `editing` (edit mode), `plates` and one for each other kind of content. Tailwind utilities are
  for layout in admin pages. Never name a class like a Tailwind utility.
- The rules of the design: no rounded corners, shadows or blur; black boxes are actions, pointed signs lead
  somewhere; color never carries meaning alone. Never hardcode a color, reference a token.
- Drawings are isometric scenes built in code (`lib/plates/scenes`). Everything in them exists in Minecraft or
  on the server, with the shape, size and colors it has there. The server draws them once and keeps them in memory.

## Uploads

Content-addressed: bytes live at `<UPLOADS_DIR>/{images,resource-packs}/<sha1>.<ext>`; the DB row is
metadata only. Rules that are load-bearing:

- `packPath()` / `imagePath()` **re-validate the sha1 against `/^[a-f0-9]{40}$/` and throw otherwise**,
  so no call site can ever turn unvalidated input into a filesystem path.
- The extension comes from validated magic bytes, never from the client's filename.
- Uploading a resource pack again is refused with the name of the existing row. Its Minecraft UUID may be
  used twice; `active` is a label for admins and says nothing about who may download a pack.
- A backup holds the rows but not the files, so after going back to one a row can point at a file that is
  gone. `getPictures()` and `getPacks()` mark it as `missing`, and uploading the same file puts it back.
- Packs stay until an admin deletes them, because an older `server.properties` may still name one.
- A deleted upload's **file goes last**, after the change is stored (`afterwards` in `storeChange`): a
  transaction that fails after all must not cost the picture.
- "Is this picture used?" is a search for its sha1 in every stored text that can hold an address, plus the
  two settings that refer to a picture by id (`loadImageUsage` in `lib/uploads.ts`).

## Admin-authored HTML

A block type can bring its own HTML, rendered through `dangerouslySetInnerHTML`. Admins are trusted
authors, and it rests on this:

1. The values an editor fills in are escaped where they are put in; `richText` values go through
   `react-markdown` and `rehype-sanitize`.
2. `lib/render-custom-html.ts` is the only way to render it, for page views and answers alike.
3. The policy in `proxy.ts` lets only scripts with the nonce of that one request run. A script or an
   `onclick` in such HTML does nothing. Embedding another site would need a change of the policy, which is
   a decision of its own.

## Deploy Reality

The live site is a **different SQLite database** on a VPS. There is no staging environment.
`./setup.sh` on the server is the only command for it: it pulls the repo, builds the image and replaces
the containers. Every start of the `web` container runs `scripts/container-start.sh` with nobody
watching: it makes a backup and applies missing migrations to a copy, which takes the database's place
once it is complete, and then runs `prisma/seed.ts`.

- **`./setup.sh` stays the only command.** Server tasks go into it, everyday tasks into `/admin`. Setup
  creates the first `OWNER`; every other account is made at `/admin/users`.
- **Never put dev-database ids in a migration.** Backfills key on stable identifiers (slug, type,
  foreign key). A hardcoded `Block.id` already broke a real deploy (`ac831b6`).
- **The seed never changes what is there.** `createStarterContent()` fills an empty database and does
  nothing otherwise; `ensureBuiltInPages()` runs on every start and adds missing built-in pages. Whatever
  has to reach the live site belongs in the second one, or in a migration.
- **New env vars go in both `.env.example` and the `docs/DEPLOYMENT.md` table.** Setup generates
  `AUTH_SECRET` and sets `AUTH_URL`; an existing server does not get a new variable by itself, so code
  must work without it or setup must add it (`write_settings` in `scripts/lib/server.sh`).

## Verification

vitest is installed (`npm test`), but used narrowly: contract tests for security gates, for what keeps
data intact (undo, revisions, the wiki entrance), and for the scripts that run unattended against the
live database. See `app/api/panel/identity/route.test.ts` and `app/api/audit-log/undo.test.ts` for the
pattern. Every test file works on its own migrated copy of an empty database outside the project
(`test/global-setup.ts`, `test/setup.ts`), never on `prisma/dev.db`. Most of the app has no test coverage;
the loop there remains typecheck → lint → (build when routing or the server/client boundary changed) →
manual walkthrough against `npm run dev`, logged in as an admin. Lean on the type system to compensate:
exhaustive `Record<Union, …>` maps, literal unions, and `satisfies` are this repo's regression net.
