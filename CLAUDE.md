# JASS — Minecraft Server Website

## Stack

Next.js (App Router, TypeScript) + Tailwind CSS + Prisma (SQLite) + Auth.js.

This project uses **Next.js 16** and **Prisma 7**, both recent major versions whose
APIs differ from older training data / tutorials. Before writing Next.js code, check
`node_modules/next/dist/docs/` (bundled docs for the exact installed version). Notable
Prisma 7 changes: config lives in `prisma.config.ts` (not `datasource url = env(...)`
in the schema), and the generated client requires an explicit driver adapter — see
`lib/prisma.ts` (uses `@prisma/adapter-better-sqlite3`).

## Commands

```bash
./setup.sh               # server: install/update/restore the live site; own computer: set up for development
npm run dev              # start dev server, http://localhost:3000
npm run build             # production build
npm run start              # run a production build
npm run lint                # eslint
npm test                     # vitest -- narrow, targeted contract tests only (see Testing below)
npm run db:seed           # fill an empty database with the starting content; adds missing built-in pages
npm run db:backup          # timestamped SQLite backup into backups/ (keeps last 7)

# Prisma
npx prisma migrate dev --name <migration-name>   # create + apply a migration
npx prisma generate                                # regenerate the client into app/generated/prisma
npx prisma studio                                    # browse the SQLite DB
```

The seed script lives at `prisma/seed.ts`, its texts in `lib/starter-content.ts`. It never
changes what is there, so it is safe to re-run. To see changed starting content, delete
`prisma/dev.db` and run `./setup.sh`.

## Known environment issue: Node V8 crash on this machine

`npm install` and some CLI tools crash with a V8 fatal error
(`InductionVariablePhiTypeIsPrefixedPoint`) on this machine's Node install. Workarounds:

- For plain `npm install`: prefix with `NODE_OPTIONS="--jitless"` (disables JIT; fine
  for install, but **breaks WebAssembly**, so never use it for Prisma commands).
- For Prisma CLI commands (which need WASM): invoke the JS entry directly with
  `--no-turbofan` instead of going through `npx`, e.g.:
  `node --no-turbofan node_modules/prisma/build/index.js migrate dev --name init`
  (`--no-turbofan` isn't allowlisted for `NODE_OPTIONS`, so it must be passed directly
  to `node` on the actual entry file, not via `npx`.)
- The same crash also hits `npx tsc` and `npm run lint` (eslint) on this machine at
  times. Same fix, invoke the entry directly:
  `node --no-turbofan node_modules/typescript/lib/tsc.js --noEmit`
  `node --no-turbofan node_modules/eslint/bin/eslint.js`
- `npm run db:seed`/`npm run db:backup` (both run via `tsx`) also crash, and the
  usual fix doesn't work here: `tsx`'s own CLI (`node_modules/tsx/dist/cli.mjs`)
  re-spawns itself as a child process, so a `--no-turbofan` passed on the parent
  `node` invocation never reaches the process that actually crashes. Bypass the CLI
  entirely and use tsx's CommonJS register hook instead, which runs in-process (no
  spawn) and still resolves the `@/...` tsconfig path aliases these scripts use:
  `node --no-turbofan -r tsx/cjs prisma/seed.ts`
  (swap the script path for `scripts/backup-db.ts` etc. as needed).

If a fresh `npm install`/`npx prisma ...`/`npx tsc`/`npm run lint`/`npm run db:seed`
fails with the fatal error above, retry with these flags before assuming something
is actually broken. `npm test` (vitest) has not been observed to hit this crash and
does not need the `--no-turbofan` workaround.

## Running the live site: only `./setup.sh`

Whoever runs the site uses one command, `./setup.sh`, and does everything else in the browser. Keep it
that way: a server task (updating, restoring, a setting) becomes part of setup, and an everyday task
becomes a page under `/admin`. Do not add npm scripts for them, or documentation that has someone type
docker commands or edit files on the server. When a step fails, setup repairs it or explains it in
plain words.

Setup creates the first `OWNER` account (`scripts/lib/owner-account.ts`). Every other account is made at
`/admin/users` by an owner or a developer. A `DEVELOPER` has every right of an `OWNER`: check for both with
`isOwnerRole()` (`lib/roles.ts`) or `requireOwner()`, never by comparing with `"OWNER"`.

## Testing

vitest is installed (`npm test`), but used narrowly: contract tests for security gates (accounts, the
panel, the wiki entrance), for what keeps data intact (undo, revisions), and for
`scripts/container-start.sh` and `scripts/backup-db.ts`, which run unattended against the live database.
It is not a project-wide suite. `app/api/panel/identity/route.test.ts` is the reference example — it
imports the route's exported handlers directly (no running server needed) and exercises them against a
real database.

Tests never touch `prisma/dev.db`: `test/global-setup.ts` migrates an empty database in a folder outside
the project, and `test/setup.ts` gives every test file its own copy before `lib/prisma.ts` is loaded.
Files can therefore run at the same time. Within a file, tests share that copy: use `clearDatabase()` from
`test/content.ts`, or clean up what a test creates.

Most of the app still has no test coverage and is verified by typecheck, lint, `next build` (when
routing or the server/client boundary changed), and a manual walkthrough against `npm run dev` — adding
vitest did not change that default; write a test file only for logic in the same risk class as the
reference example (a security gate, a data-integrity invariant), not as a blanket expectation.

## Environment variables

`./setup.sh` creates these files from `.env.example`: `.env` for development, `.env.production` on a
server.

- `DATABASE_URL` — SQLite file path (default `file:./prisma/dev.db`)
- `AUTH_SECRET` — Auth.js session secret
- `AUTH_URL` — public origin of the live site; also the base for absolute links (`lib/site-url.ts`)
- `MC_SERVER_HOST` / `MC_SERVER_PORT` — Minecraft server for the live Minecraft-Java status ping

## Production-safety check (mandatory — every change, not just migrations)

This checkout is the development/source repository, not the live site. Work in
this workspace does not modify the deployed VPS; the live site is updated by
running `./setup.sh` there, which pulls this repository and replaces the
container. On every start the container applies missing migrations, to a copy
that then takes the database's place, and runs the seed
(`scripts/container-start.sh`, see `docs/DEPLOYMENT.md`): unattended, and
against **a different SQLite database than this dev machine's**. A change
that only works against *this* `prisma/dev.db` is not done. This already
broke a real deploy once — commit `ac831b6`: a migration's backfill `UPDATE`
statements had `Block.id` values hardcoded from this dev database; those ids
don't exist on any other database, so `migrate deploy` failed with a
FOREIGN KEY constraint error on the remote server. Treat that as the
concrete failure mode to check for, not a hypothetical.

Before considering **any** change complete that touches
`prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, environment
variables, or `Dockerfile`/`docker-compose.yml`/`Caddyfile`:

- [ ] **No hardcoded ids/rows from this dev database in a migration.** Any
      data backfill in a `migration.sql` must be expressed as a query keyed
      on stable schema-level identifiers (unique slugs, type strings,
      foreign keys already in place) — never a literal id, count, or other
      value read off this machine's `prisma/dev.db`. Scan the migration for
      anything that looks like a Prisma cuid before calling it done.
- [ ] **`prisma/seed.ts` never changes what is there.** `createStarterContent()`
      only fills an empty database. Everything outside of it runs on every
      start against a live database that already has real content: it may add
      a row after proving that it is missing, and nothing else.
- [ ] **New/changed env vars are documented** in both `.env.example` and the
      table in `docs/DEPLOYMENT.md`, not just read via `process.env`
      somewhere.
- [ ] **New Docker/deploy-file dependencies are reflected.** A new package
      needing native compilation, a new directory that needs bind-mounting,
      or a new required build step — update `Dockerfile`/
      `docker-compose.yml`/`docs/DEPLOYMENT.md` to match rather than letting
      them silently drift from what the app actually needs.
- [ ] **No dev-only artifacts leak into what gets pushed** — temporary test
      accounts, scratch pages/posts/tags created for interactive
      verification, debug logging. Any temp admin account created to test a
      change must be deleted again before the change is considered done, not
      left sitting in the dev DB.

There's no staging environment for this project (see `docs/DEPLOYMENT.md`),
so this is a careful reading pass over the diff — migration SQL and seed
changes especially — not a live rehearsal against a second database.

## Page slugs and redirects

Custom page slugs may contain one to three lowercase kebab-case segments joined
by `/` (for example, `games/minecraft`). Exact static slugs remain reserved,
and nested slugs cannot begin with `admin`, `api`, `login`, `account`, `news`,
`resource`, or `panel`; nested paths under `rules`, `wiki`, and `home` remain valid.
Pages may optionally redirect to an absolute HTTP(S) URL or a root-relative
path. Protected pages cannot redirect, and root-relative redirect chains are
cycle-checked before they are written.

Renaming a page leaves a hidden page at the old address that forwards to the new one.

Auth.js JWT sessions refresh role, email, and name from the live user row on each authenticated request.
Changing a password signs out every other browser of that account.

## Changing data

All requests share one SQLite connection, so a write outside of a transaction can disappear when another
request's transaction rolls back. Every change therefore goes through `changeResponse()`
(`lib/change-response.ts`): one transaction, with everything it depends on read inside it, a history
entry, and the answer. ESLint refuses writes past it. Undo (`lib/audit-undo.ts`) works on those entries.

## The wiki entrance

`/api/wiki` lets an assistant (a language model) keep the wiki up to date with a key that opens nothing
else. An owner makes the key at `/admin/wiki-assistant`. `GET /api/wiki` answers with everything the
assistant has to know; that text comes from `lib/wiki-entrance/{guide,standards}.ts` and is part of the
contract, so a change to what the entrance accepts, or to the wiki's standards, has to change it too.
`app/api/wiki/route.test.ts` holds the promises.

## Project structure

- `app/` — routes, layouts, pages (App Router)
- `components/` — shared UI components
- `components/blocks/` — `views/` is what visitors get as finished HTML, `editors/` what admins load in edit mode
- `lib/` — data layer, Prisma client singleton, utilities; one concern per module
- `prisma/` — schema, migrations, and the local SQLite DB file
- `app/styles/` — the design: colors, type, and component classes, one file per part of the page
- `test/` — vitest global setup/teardown and env setup (see "Testing" above); test files themselves
  live next to the code they cover (e.g. `app/api/panel/identity/route.test.ts`)

## Agent workflow

Non-trivial work runs through **`/orchestrator`** (`.claude/commands/orchestrator.md`): scope →
explore → design → harden the design → implement → verify → production-safety pass → review →
sync docs → feed the hardening pattern library → keep the agent/skill files current → summarize.

- **Project agents** live in `.claude/agents/`. The workflow ones are `code-explorer`, `architect`,
  `code-architect`, `planner`, `hardening-analyst`, `build-error-resolver`, `code-reviewer`,
  `security-reviewer`, `silent-failure-hunter`, `performance-optimizer`, `refactor-cleaner`, and
  `doc-updater`. `hardening-analyst` is the adversarial pass — it reviews a plan *before* code is
  written and the implementation again afterwards, and it carries a numbered Pattern Library of
  defect shapes that have actually occurred in this codebase.
- **Project skills** are `jass-stack-pro` (this stack and this app's architecture) and
  `typescript-coding-standards` (general TypeScript style here). Both live under `.claude/skills/`
  and are mirrored into `.agents/skills/` for Codex.
- The hardening Pattern Library is **append-only and grows every run**. `hardening-analyst` cannot
  edit its own file; whoever ran the workflow appends the new patterns it proposes, numbering them
  sequentially and never renumbering existing entries.

### Ephemeral planning documents (`PLAN.md`)

`PLAN.md` in the project root is an **ephemeral work queue, not documentation**. It is never a source
of truth about how the site behaves, and its contents are never migrated into `README.md`,
`AGENTS.md`, `docs/DEPLOYMENT.md`, or a code comment. The only valid edits are adding scoped work,
deleting items that have landed, and clearing the file back to its reusable skeleton once the queue is
empty. Do not delete the file itself.

### Git

Read-only git (`git status`, `git diff`, `git log`, `git show`) is expected — the production-safety
pass above is a careful read of the diff. **Never commit, push, branch, stage, reset, revert, stash,
or rewrite history**; the user owns every write to git history.

### No AI-attribution in shipped artifacts

No code comment, JSDoc, schema comment, documentation line, or commit message may reference AI agents,
reviews, or the orchestration process — no "found in review", no agent names, no `PLAN.md` phase
labels or decision numbers. State the underlying reasoning directly, the way `lib/auth-guard.ts` and
`lib/uploads.ts` already do: a comment must explain why the rule exists and still make sense to
someone reading the file cold.
