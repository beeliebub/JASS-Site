#!/usr/bin/env bash
#
# Entrypoint of the web container: gets the database ready, then runs the
# command it was given (the web server). It runs on every start, so a fresh
# install, an update and a plain restart all take the same path.
#
# Whether this is a new site is decided by the database itself. Existing
# content is never changed: the seed fills an empty database, and otherwise only
# adds pages that are missing.

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

: "${DATABASE_URL:?DATABASE_URL is not set (docker-compose.yml sets it)}"
database="${DATABASE_URL#file:}"

say() { printf '[start] %s\n' "$*"; }
# --no-turbofan: see "Known environment issue" in CLAUDE.md.
prisma() { node --no-turbofan node_modules/prisma/build/index.js "$@"; }
seed() { node --no-turbofan -r tsx/cjs prisma/seed.ts; }

# The backup container takes the same lock. After a server reboot Docker starts
# both at once, and while a snapshot reads the file nobody can write in it.
exec 9>"$database.lock"
flock 9

# A database is created or changed under another name, and put in place when it is
# complete. Wherever this is cut off, by a power cut for example, the next start
# finds what was there before and begins again. Changed in place, it would be stuck
# between two versions: Prisma does not go on with a migration that was cut off.
new="$database.new"
put_in_place() {
  sync "$new"
  # Left behind by the old database, it would be replayed into this one.
  rm -f "$database"-journal "$database"-wal "$database"-shm
  mv "$new" "$database"
}

if [[ ! -s "$database" ]]; then
  if compgen -G "backups/*.db" >/dev/null; then
    say "The database is missing, but there are backups of it. Not starting, because an empty"
    say "site would take its place and, within days, push those backups out. Run ./setup.sh on"
    say "the server: it can bring back a backup, or start over."
    exit 1
  fi
  say "No database yet: creating one with the starter pages."
  rm -f "$new" "$new"-*
  DATABASE_URL="file:$new" prisma migrate deploy
  DATABASE_URL="file:$new" seed
  put_in_place
else
  if ! prisma migrate status >/dev/null 2>&1; then
    # Is something left of an attempt that failed or was cut off, and has nobody used
    # the database since? Then the backup made for it will do. Another one for every
    # attempt would push older backups out.
    if [[ ! "$new" -nt "$database" ]]; then
      say "This version changes the database. Saving a copy first."
      node --no-turbofan -r tsx/cjs scripts/backup-db.ts --before-update
    fi
    rm -f "$new" "$new"-*
    touch "$new"
    if ! { prisma db execute --stdin <<<"VACUUM INTO '$new'" && DATABASE_URL="file:$new" prisma migrate deploy; }; then
      say "The database could not be updated to this version, so the site is not starting."
      say "Nothing in it was changed. ./setup.sh can go back to the version from before."
      exit 1
    fi
    put_in_place
  fi
  # Adds pages that newer versions need. It reports a conflicting custom page as
  # a failure. That needs an admin's attention, but it is no reason to keep the
  # whole site offline.
  seed || say "WARNING: a required page could not be set up; see the lines above. The site works otherwise."
fi
# What a newer version left that did not work, before ./setup.sh went back to this one.
rm -f "$new" "$new"-*

# ./setup.sh leaves this file when it puts a backup in place. A key of the wiki
# assistant that was removed after that backup was made would work again, so the
# site starts without any keys, or not at all.
if [[ -e "$database.restored" ]]; then
  say "The database comes from a backup: removing the keys of the wiki assistant."
  prisma db execute --stdin <<<'DELETE FROM "WikiKey";'
  rm -f "$database.restored"
fi

exec 9>&-
say "Database ready."
exec "$@"
