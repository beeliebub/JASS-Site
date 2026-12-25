# Deployment

How the live site is put together, and why. To install or update it, run
`./setup.sh` on the server; the README describes that. Nothing in this document
has to be done by hand for it.

## Hosting decision: VPS (Docker + Caddy), not Vercel

**Recommendation: deploy alongside the existing Minecraft server on a VPS,
running the app in Docker behind a host-level Caddy reverse proxy.**

### Why not Vercel

The app persists all editable content in SQLite via
`@prisma/adapter-better-sqlite3`, reading/writing a single file at
`prisma/dev.db` (see `lib/prisma.ts`, `prisma.config.ts`). Vercel's serverless
functions have an ephemeral, read-mostly filesystem with no persistent local
disk shared across invocations or deployments — a SQLite file written on one
invocation is not guaranteed to exist (or be current) on the next. That's
disqualifying for this app as it stands: every `ContentBlock`/`Rule`/
`Feature`/`Post` edit and every admin login would be at risk of silently not
persisting.

Making Vercel viable would mean migrating off SQLite to a remote database
(e.g. hosted Postgres) — swapping `@prisma/adapter-better-sqlite3` for a
Postgres driver adapter, updating `prisma/schema.prisma`'s `datasource`
provider, writing/running a data migration, and taking on a network hop (and
its cost) for every query that today is a local file read. That's a real
migration project, not a deployment step, and it's out of scope for "ship
what's built." It's worth revisiting later if the site needs Vercel's global
edge network or team-based preview deployments — it doesn't today.

### Why the VPS route fits

- **Zero DB migration.** SQLite-on-a-single-VPS-with-a-persistent-volume is
  exactly the deployment model the app already assumes in dev.
- **Already paying for the infrastructure.** The real Minecraft server is at
  `justasimpleserver.net` — presumably already a VPS somewhere. Running the
  website alongside it means one host to patch, monitor, and pay for instead
  of two separate platforms with different operational models.
- **Docker keeps the deploy reproducible** (Node 24 whatever the server has,
  and exactly the package versions of `package-lock.json`) without needing a
  full CI/CD platform, and isolates the site from whatever else runs on the
  host, notably the Minecraft server.
- **Caddy** gets automatic HTTPS (Let's Encrypt) with a short config and
  no separate certbot/nginx setup.

## How it fits together

```text
visitor ──https──> Caddy (on the server, ports 80 and 443)
                     ├─ /panel ....... JASS Panel daemon, when installed
                     ├─ /api/panel ... refused
                     └─ the rest ──> container "web" (127.0.0.1:3000)
                                       └─ data/db, data/uploads
                                     container "backup" ──> data/backups
```

| File | What it does |
|---|---|
| `setup.sh`, `scripts/lib/` | The only command. Installs, updates, restores a backup, sets a new password for an owner or developer, changes the address. Installing and updating are the same steps, each of which looks at what is already there, so it can be run again at any time. |
| `Dockerfile` | Builds the image, with the Next.js production build and everything the start-up script needs. |
| `docker-compose.yml` | The two containers. `web` is only reachable from the server itself. Everything the site stores is in `./data`, outside the image. Neither has the special rights of root, except to write in `./data`, and Docker keeps at most 30 MB of what each prints. |
| `scripts/container-start.sh` | Runs on every start of `web`; see [Updates](#updates). |
| `scripts/container-backup.sh` | Runs in `backup`; see [Backups](#backups). |
| `Caddyfile` | Template for the site's part of `/etc/caddy/Caddyfile`. |
| `.env.production` | The settings of this server, created by setup and readable only by its owner. |
| `data/running-version` | The commit the running site was built from. |
| `data/way-back`, `data/unfinished` | Only there during an installation or update, or after one that was cut off; see [Updates](#updates). |
| `setup.log` | The details of the last run of setup. |

Setup writes the site's settings between two marker lines in
`/etc/caddy/Caddyfile` and leaves the rest of that file alone, so other
websites on the same Caddy keep working. Before it changes the file it checks
the new version and keeps a copy of the old one. It never touches
`/etc/caddy/conf.d/`. Every update of the site also updates Caddy itself, which
Ubuntu's automatic updates leave out. If that fails, setup says so and goes on.

Setup does not switch on a firewall. The app only listens on the server
itself, so it does not need one, and a firewall that is switched on by a
website installer cuts off services it does not know about, such as the
Minecraft server. If `ufw` is already active, setup lets ports 80 and 443
through.

When visitors cannot reach the site yet, or not with `www.` in front, setup says
which DNS record to change. For that it asks Cloudflare's public DNS service
where the domain leads, and `icanhazip.com` for this server's public address.

The app itself refuses requests that are too large, and says so: more than 10 MiB
for a picture, 256 MiB for a resource pack, and 1 MiB or less for everything
else. Caddy has no limit of its own by default. The `Caddyfile` sets one of 2 MB
for everything but the two uploads, so that a flood of data does not reach the
app.

## Updates

`./setup.sh` downloads the latest version, builds it while the old one keeps
running, and then replaces the containers, which takes a few seconds. A build
that fails is tried once more, unless the server ran out of memory.

If the new version does not start, or does not answer within four minutes, setup
puts back the old image, the old code and, if the new version had already
changed it, the old database. That is only possible when the old version works,
so an update begins by starting it if it is not running. Until the new version
has proven itself, `data/way-back` holds the commit of the old one. That way an
update that was cut off, by a lost connection or Ctrl-C for example, can still be
finished or undone by the next run.

The files in the folder are expected to be exactly what was downloaded. If
someone edited them on the server, or the history of the repository was
rewritten, an update cannot simply continue from them. Setup then asks before it
replaces them, and keeps the old state as a git branch called
`before-update-<date>-<time>`.

Every start of the `web` container brings the database up to date before the
web server runs, whether it was started by setup, by a reboot or by hand:

1. If there is no database, it creates one with the starter content. It
   refuses to do so when `data/backups` holds backups: then the database has
   been lost, and an empty site would push the backups out within days. Setup
   offers to go back to one of them.
2. If this version has new migrations, it makes a backup and applies them
   (`prisma migrate deploy`) to a copy of the database, which takes its place
   once it is complete. So whatever goes wrong, a power cut included, the
   database stays as it was. If a migration fails, the site does not start.
3. It runs `prisma/seed.ts`, which adds pages that newer versions need and never
   changes what is there. Migrations alone are not enough: the protected
   `resource`, `login`, `account` and `admin` pages were once missing from the
   live site because only migrations were run on it.
4. If setup has just put a backup in place, it removes the keys of the wiki
   assistant. One that was removed after the backup was made would otherwise
   work again.

`scripts/container-start.test.ts` guards these rules.

### A private repository

Setup downloads updates as the user who cloned the site, and cannot log in to
GitHub. If the repository is private, put a login into the address when you
clone it: your GitHub name and an
[access token](https://github.com/settings/personal-access-tokens) that may only
read the contents of this repository.

```bash
git clone https://NAME:TOKEN@github.com/beeliebub/JASS-Site.git
```

Git keeps the address in `.git/config`, so updates work as well. When the token
expires, or if the site is there already, run
`git remote set-url origin <the same address>` in its folder.

## JASS Panel daemon

The Minecraft server control panel is a separate process and repository on
the VPS. In production, Caddy sends `/panel` and `/panel/*` to that daemon
using a snippet under `/etc/caddy/conf.d/`, which the operator writes from the
block the panel installer prints; these paths do not render through
Next.js. The Next `/panel` page is a signed-in fallback for local development
or a missing Caddy route. The daemon depends on this app to check sessions, so
the panel cannot authenticate users while the site app is unavailable.

The site is the source of the shared visual tokens: the colors of every theme
in `app/styles/themes.css`, fonts and text sizes in `app/globals.css`. The
daemon UI should use those tokens while keeping its own denser server dashboard
and navigation so it remains clearly an operator tool. Site-owned panel links
and fallback pages continue to use the website's components and tokens.

The daemon must verify the browser session by making a loopback request to
`http://127.0.0.1:3000/api/panel/session` and forwarding the browser's `Cookie`
header verbatim. It must not forward or trust identity headers. A successful
response uses the standard `{ data: { user } }` envelope and returns only
`id`, `email`, `name`, and `role`; every role passes this app's gate. The site
has a third one, `DEVELOPER`, with the rights of an owner. The daemon never
sees that name: all three panel endpoints report a developer as `OWNER`
(`panelRole` in `lib/roles.ts`), so it has an owner's rights there too. The
daemon can cache positive results for a few seconds, but must not cache a denial
or server error.

For scheduled actions with no browser cookie (timed restarts), the daemon
instead calls `POST http://127.0.0.1:3000/api/panel/identity` with
`{ "userId": "<id>" }` (the website's own `User.id`, `^[A-Za-z0-9_-]{1,64}$`,
one key, under 1 KiB) and no cookie or forwarded header at all. It re-checks
the database on every call -- no caching anywhere in the response path -- so
a demotion or deletion takes effect on the very next scheduled run. A match
returns `{ data: { user: { id, role } } }` with only those two fields; a
missing, deleted, or ineligible-role user returns `{ data: { user: null } }`,
indistinguishable from each other on purpose. A `5xx` means the lookup itself
failed and must never be read as "not eligible" -- the daemon should pause
the scheduled action rather than cancel it. A non-`POST` method gets `405`
with `Allow: POST`; a malformed body gets `400`.

The daemon owns panel capabilities. An OWNER must be able to grant or revoke
for an ADMIN every panel capability that an OWNER can use, including
capabilities added later. Keep the grant interface OWNER-only and associate
grants with the user's stable `id`; this site returns `role` so the daemon can
distinguish an OWNER from an ADMIN, but it does not store or enforce panel
capability grants.

For the panel's Access screen, the daemon also calls `GET
http://127.0.0.1:3000/api/panel/accounts` with the signed-in person's own
`Cookie`, but only on behalf of an owner or a panel operator. It returns every
account (`id`, `email`, `name`, `role`) to an admin-role session only, so
existing accounts can be granted without their holders opening the panel first.
Nothing else reads that list, and the daemon never uses it to decide access.

- `401` means there is no valid live session. Send the browser to
  `/login?next=/panel&reauth=1` so a session accepted by the site but rejected
  by the daemon does not enter a redirect loop.
- `403` means the user is signed in but does not have an allowed role. Show a
  terminal no-access page; do not redirect to sign-in. At the moment
  every role passes this gate.
- A `5xx`, timeout, or network error means authentication is temporarily
  unavailable. Fail closed and show a temporary-unavailable page.

All three endpoints reject non-loopback `Host` values, and the public Caddy site
returns `404` for `/api/panel` and `/api/panel/*`. The Host check is defense in
depth, not a network boundary; the boundary is that Docker Compose binds the
app to `127.0.0.1:3000`.

`AUTH_URL` has to be the public HTTPS origin, which is what setup writes. Its
protocol determines whether Auth.js expects the secure cookie name; the daemon
must forward the cookie it received from the browser unchanged. A missing or
incorrect value can make the loopback check reject every browser session.

The daemon owns its Content-Security-Policy, framing, referrer, and robots
headers because Caddy routing bypasses Next.js response headers. After the
daemon is installed, `curl -I https://<host>/panel/` should include
`Content-Security-Policy`, `X-Frame-Options`, `Referrer-Policy`,
`X-Content-Type-Options`, and `X-Robots-Tag: noindex`. A request to the site
root only verifies the Next.js upstream.

The site and panel share an origin, so code that runs on a page of the site
could use the panel as whoever is signed in. `proxy.ts` therefore only lets
scripts run that carry the random word of that one request, which nothing an
ADMIN writes into a page does, raw HTML included. A link or a form on a page
can still lead to the panel, so the panel itself has to make sure that a change
was asked for on its own pages. Moving it to a separate subdomain would remove
the shared origin.

### Panel deployment checks

A custom page called `panel` or `panel/...` would be hidden by the panel's
route. Every installation and update checks for this and ends with a note that
says `FAILED` when there is one. Do not install or enable the daemon until that
page is renamed or deleted on the site (`/admin/pages`) and setup no longer
shows the note.

The panel's `/panel` route is not in the Caddyfile template. Write the block
the panel installer prints to `/etc/caddy/conf.d/jass-panel.caddy`, then run
`sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile` and
`sudo systemctl reload caddy`.

Before installing the daemon, confirm that the live Caddyfile imports
`/etc/caddy/conf.d/*.caddy`; otherwise `/panel` silently reaches the Next
fallback page. The panel installer does not check this, because it does not
read or write the proxy. On the VPS, validate the Caddyfile with both an empty
and a populated `conf.d` directory and confirm the imported `/panel` handler
wins over the default app handler. The snippet must use mutually exclusive
`handle` blocks; a loose `reverse_proxy` can sort after the default handler.
`handle` takes a single matcher, so the repository Caddyfile lists its public
`/api/panel` paths in a named `path` matcher; Caddy 2.11.6 rejects a multi-path
`handle` line at load time.
Check the path matrix for public
`/api/panel` variants against the installed Caddy version before enabling the
daemon.

### Resource-pack hosting

Every pack uploaded on the `/resource` page is stored under
`UPLOADS_DIR/resource-packs/<sha1>.zip` and gets its own public download URL:

```text
https://<site>/api/resource-pack/<id>
```

Players get the newest pack on the page. Admins see all of them there, each with
its three lines for `server.properties`:

```text
resource-pack=https\://<site>/api/resource-pack/<id>
resource-pack-sha1=<sha1>
resource-pack-id=<uuid>
```

The backslash before `://` is required by Java's `server.properties` parser. A
new pack takes over the UUID of the newest one, because Minecraft then treats it
as a new version of that pack; under "Advanced" an admin can choose otherwise.
UUIDs are therefore intentionally not unique across rows. The mark "Old version"
(`active` in the database) is a note for staff and changes nothing for players.
`/api/resource-pack/meta` lists every pack, newest first.

An upload has to be a zip archive with `pack.mcmeta` at its top and an `assets`
folder. One with the SHA-1 of a stored pack is rejected with `409 Conflict`,
unless the file of that pack is lost, which can happen after going back to a
backup: then it is put back, and the pack keeps its URL. Packs are not pruned
automatically, and an admin can delete any individual pack from `/resource`.
Deleting a pack removes its row and stored file, so its ID URL then returns `404`.

There is no download at `/api/resource-pack` without an ID. A `server.properties`
from the time when there was needs the address of one particular pack.

## Settings

Setup creates `.env.production` on a server and `.env` for development, both
from `.env.example`. On a later run it only changes what was asked for.

| Variable | On a server |
|---|---|
| `DATABASE_URL` | Set by `docker-compose.yml` to the file in the bind mount, whatever `.env.production` says. |
| `AUTH_SECRET` | Generated by setup, for this server only. Replacing it signs everyone out. |
| `AUTH_URL` | The public address, such as `https://justasimpleserver.net`. Auth.js builds its redirects from it, and its protocol decides the name of the session cookie, so a wrong value breaks signing in. Link previews and resource-pack addresses use it too. |
| `MC_SERVER_HOST` / `MC_SERVER_PORT` | The address players use. The site asks that server for its status. A new site also starts with it as the address that players copy; from then on that is a text, changed on the front page. `localhost` does not work: inside the container that is the container itself. |
| `NEXT_PUBLIC_SITE_URL` | Optional, and normally left out. Overrides `AUTH_URL` for link previews and resource-pack addresses (`lib/site-url.ts`). |
| `UPLOADS_DIR` | Set by `docker-compose.yml` to the bind mount for uploads. |

### Live sessions and owner recovery

The JWT callback re-reads the user's live row on each authenticated request
and refreshes the session's role, email, and name. A session for a deleted
user ends with the next request. If the database lookup fails temporarily, the
callback logs the error and retains the current token so one transient SQLite
error does not clear every user's cookie; the panel session endpoint fails
closed when its own live-user lookup fails.

The site refuses to demote or delete the last `OWNER`, also when a `DEVELOPER`
asks. An owner or developer who forgot the password gets a new one with
`./setup.sh`, which can also make an owner again should there be none.

## Checklist for a release

Setup takes care of the secrets, the address, the database, HTTPS and the
backups. What it cannot judge:

- [ ] **Re-run `npm audit`** and judge each finding by whether a visitor can
      reach that code. The image holds all packages, development tools too,
      because the Prisma CLI and `tsx` run at every start; but only what the
      site itself loads ever sees a visitor's request. Do **not** run
      `npm audit fix --force` — it would downgrade to breaking major versions.
      Four findings are known, all in Prisma's command line: it brings along
      `mysql2` for MySQL databases, of which this site has none, and `effect`
      for reading its own settings. No request of a visitor gets there.
- [ ] **Verify security response headers** are present on a live response:
      `curl -I https://<host>` and confirm `Content-Security-Policy`,
      `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
      `Strict-Transport-Security`, and `X-Frame-Options` are all set (see
      `next.config.ts`'s `headers()`, and `proxy.ts` for the
      `Content-Security-Policy` of the pages).
- [ ] **After installing the panel daemon**, request
      `curl -I https://<host>/panel/` and confirm
      `Content-Security-Policy`, `X-Frame-Options`, `Referrer-Policy`,
      `X-Content-Type-Options`, and `X-Robots-Tag: noindex` come from the
      daemon route.

## Backups

The `backup` container copies the database once a day to
`data/backups/dev-<date>-<time>.db`, with the time in UTC. It looks at the age
of the newest copy rather than at the clock, so a server that was off at night
catches up, and restarting does not make extra copies. It is a container because
the job needs Node and the path of the live database, and the server itself has
neither.

Two more kinds of copies are made at the moment they matter:
`before-update-*.db` when a new version is about to change the database, and
`before-restore-*.db` when setup is about to replace it, to go back to a backup
or to undo a failed update.

`scripts/backup-db.ts` makes all of them. It uses SQLite's `VACUUM INTO`,
because copying the file while the site is running can catch it halfway through
a change. A copy gets its final name once it is complete. The script refuses to
copy an empty database, so that empty copies cannot push out good ones. It keeps
the last 7 daily copies and the last 5 of each other kind, going by the time in
their names.

Admin > Settings shows the time of the newest copy, and warns when the last daily
one is more than two days old. `./setup.sh` does the same when it starts. Owners
and developers can download every copy there (`/api/backups/<name>`). Admins
cannot, because a copy holds the password hashes of all accounts.

To go back to one, run `./setup.sh` and choose "Go back to a backup". It warns
when the backup is damaged and makes a copy of the current state first. If the
site does not start with the backup, it puts that copy back. The keys of the wiki
assistant are not brought back; an owner or developer makes a new one under
`/admin`.

The copies are on the same server as the site, and uploaded files
(`data/uploads`) are not in them. If the server itself is lost, so are they. To
be safe against that, download a backup under Admin > Settings from time to
time, and the folder `data/uploads`, for example over SFTP. On a new server,
install the site, put the files back in `data/backups` and `data/uploads`, and
choose "Go back to a backup".
