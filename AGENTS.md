<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# JASS — agent & LLM guide

Cross-tool instructions for any coding agent (Claude Code, Codex CLI, Cursor, or a
plain LLM). Claude Code also reads `CLAUDE.md`; **Codex and most other tools do not**,
so the load-bearing project rules are summarized below. When they conflict, `CLAUDE.md`
is authoritative for Claude Code.

## Stack

Next.js 16 (App Router, TypeScript) + Tailwind CSS + Prisma 7 (SQLite) + Auth.js. It is
the website for a Minecraft server. Prisma 7 differs from older tutorials: config lives
in `prisma.config.ts`, and the client needs an explicit driver adapter (see
`lib/prisma.ts`, `@prisma/adapter-better-sqlite3`).

## Critical rules (read before coding)

### Node V8 crash on this machine
`npm install` and several CLI tools crash with a V8 fatal error
(`InductionVariablePhiTypeIsPrefixedPoint`) on this machine. Workarounds:
- `npm install` → prefix `NODE_OPTIONS="--jitless"` (breaks WASM — never use for Prisma).
- Prisma CLI → invoke the JS entry directly with `--no-turbofan`, e.g.
  `node --no-turbofan node_modules/prisma/build/index.js migrate dev --name <name>`.
- `tsc` / eslint → `node --no-turbofan node_modules/typescript/lib/tsc.js --noEmit`,
  `node --no-turbofan node_modules/eslint/bin/eslint.js`.
- Seed / backup (tsx) → `node --no-turbofan -r tsx/cjs prisma/seed.ts`.

Retry with these flags before assuming something is actually broken.

### Running the live site: only `./setup.sh`
Whoever runs the site uses one command, `./setup.sh`, and does everything else in the browser. A server
task becomes part of setup, an everyday task becomes a page under `/admin`. Do not add npm scripts for
them, or documentation that has someone type docker commands or edit files on the server. Setup creates
the first `OWNER` account; every other account is made at `/admin/users` by an owner or a developer. A
`DEVELOPER` has every right of an `OWNER`: check for both with `isOwnerRole()` (`lib/roles.ts`) or
`requireOwner()`, never by comparing with `"OWNER"`.

### Production-safety (every change touching prisma/, seed, env, or deploy files)
This checkout is the development/source repository, not the live site. The live site is updated by running
`./setup.sh` on a VPS, which pulls this repo and replaces the container. Every start of the container
applies missing migrations, to a copy that then takes the database's place, and runs the seed
(`scripts/container-start.sh`): unattended, against a **different** SQLite database. There is no staging
environment — this is a careful read of the diff.
- **No hardcoded ids/rows from this dev DB in a migration.** Backfills must key on
  stable identifiers (slugs, type strings, FKs), never a literal cuid/id/count read off
  `prisma/dev.db`. (A hardcoded id already broke a real deploy once — commit `ac831b6`.)
- **`prisma/seed.ts` never changes what is there** — it fills an empty database, and otherwise only adds
  a row after proving that it is missing. Its texts are in `lib/starter-content.ts`.
- **New/changed env vars** documented in both `.env.example` and `docs/DEPLOYMENT.md`.
- **New Docker/deploy dependencies** reflected in `Dockerfile` / `docker-compose.yml` /
  `docs/DEPLOYMENT.md`.
- **No dev-only artifacts** (temp admin accounts, scratch pages, debug logging) left behind.

Custom Page slugs may contain one to three lowercase kebab-case segments joined
by `/`. Exact static slugs remain reserved; nested slugs cannot begin with
`admin`, `api`, `login`, `account`, `news`, `resource`, or `panel`. Pages may redirect to
absolute HTTP(S) URLs or root-relative paths, but protected pages cannot redirect.
Nested paths under `rules`, `wiki`, and `home` remain valid.

Auth.js JWT sessions refresh role, email, and name from the live user row on each authenticated request.

### Changing data
All requests share one SQLite connection, so a write outside of a transaction can disappear when another
request's transaction rolls back. Every mutating route is: guard → editing lock → `readBody(req, schema)`
→ `changeResponse(...)` (`lib/change-response.ts`), with everything it depends on read inside that
transaction, and a `recordAuditLog(...)` so that it can be undone. ESLint refuses writes past it.

### The wiki entrance
`/api/wiki` lets a language model keep the wiki up to date with a key that opens nothing else
(`/admin/wiki-assistant`). What `GET /api/wiki` tells it (`lib/wiki-entrance/{guide,standards}.ts`) is part
of the contract: change it together with what the entrance accepts.

### Verification
Typecheck → lint → build only when routing or the server/client boundary changed → manual walkthrough
against `npm run dev`. vitest (`npm test`) is installed, but used narrowly: contract tests for security
gates (see `app/api/panel/identity/route.test.ts`), for what keeps data intact (undo, revisions, the wiki
entrance), and for the scripts that run unattended against the live database
(`scripts/container-start.test.ts`), not a project-wide suite. Every test file gets its own migrated
database outside the project (`test/global-setup.ts`), never `prisma/dev.db`. Most of the app still has no
test coverage and relies on the manual walkthrough.

### `PLAN.md` is an ephemeral work queue, not documentation
Never treat it as a source of truth about how the site behaves, and never migrate its contents into
`README.md`, `AGENTS.md`, `docs/DEPLOYMENT.md`, or a code comment. Valid edits: add scoped work, delete
items that have landed, clear it back to its reusable skeleton when empty. Do not delete the file.

### Git
Read-only git is expected (the production-safety pass is a careful read of the diff). **Never commit,
push, branch, stage, reset, revert, stash, or rewrite history** — the user owns git history.

### No AI-attribution in shipped artifacts
No code comment, JSDoc, schema comment, doc line, or commit message may reference AI agents, reviews,
or the planning process — no "found in review", no agent names, no `PLAN.md` phase labels or decision
numbers. State the reasoning directly; a comment must stand on its own to someone reading the file
cold.

## Skills

Reusable, task-specific playbooks. Load a skill's `SKILL.md` when the task matches.

- **Claude Code** auto-discovers them under `.claude/skills/<name>/`.
- **Codex / other tools** read them under `.agents/skills/<name>/` (each also has an
  `agents/openai.yaml` interface file). The two trees hold the same skills.

**Project-specific (written for this codebase, prefer these over the generic ones):**
`jass-stack-pro` — this stack (Next 16 / Prisma 7 / Auth.js v5) and this app's architecture: the
block system, the route contract, theming, uploads, and the deploy reality.
`typescript-coding-standards` — TypeScript conventions here: type design, Zod style, error handling,
async discipline, module boundaries, and how changes are verified.

Generic (cross-project baselines): `prisma-patterns`, `database-migrations`, `backend-patterns`,
`api-design`, `error-handling`, `nextjs-turbopack`, `react-patterns`, `react-testing`,
`react-performance`, `frontend-patterns`, `frontend-a11y`, `design-system`,
`frontend-design-direction`, `make-interfaces-feel-better`, `motion-ui`,
`coding-standards`, `verification-loop`, `tdd-workflow`, `security-review`,
`git-workflow`, `e2e-testing`, `docker-patterns`, `deployment-patterns`.

## Agents / subagents

- **Claude Code** — specialist subagents live in `.claude/agents/*.md` (invoke via the
  Task tool). Highlights: `code-reviewer`, `code-simplifier`, `code-architect`,
  `react-reviewer`, `typescript-reviewer`, `database-reviewer`, `security-reviewer`,
  `silent-failure-hunter`, `build-error-resolver`, `react-build-resolver`,
  `refactor-cleaner`, `performance-optimizer`, `a11y-architect`, `tdd-guide`,
  `e2e-runner`, `planner`, `architect`, `spec-miner`, `doc-updater`, `docs-lookup`,
  and more. `hardening-analyst` is the adversarial pass: it reviews a plan *before* code is written
  and the implementation again afterwards, against a numbered Pattern Library of defect shapes that
  have actually occurred in this codebase.
- **Orchestrated workflow** — `/orchestrator` (`.claude/commands/orchestrator.md`) drives the full
  sequence: scope → explore → design → harden the design → implement → verify → production-safety
  pass → review → sync docs → append newly discovered hardening patterns → keep the agent/skill files
  current → summarize. The pattern library is append-only and grows every run.
- **Codex CLI** — role agents live in `.codex/agents/*.toml`, registered in
  `.codex/config.toml` (`explorer`, `reviewer`, `docs_researcher`). Steer them with
  `/agent`. There is no orchestrator equivalent; drive the same sequence manually and follow the same
  rules. See `.codex/AGENTS.md` for Codex specifics.
