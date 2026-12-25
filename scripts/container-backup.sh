#!/usr/bin/env bash
#
# Runs in the backup container (docker-compose.yml): one database snapshot a
# day, kept in data/backups on the server.
#
# The age of the newest snapshot decides, not how long this has been running.
# A restart therefore never adds an extra copy (seven restarts in a day would
# otherwise push a week of history out), and a server that was off at night
# catches up when it comes back.

set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

database="${DATABASE_URL#file:}"

while true; do
  recent="$(find backups -maxdepth 1 -name 'dev-*.db' -mmin -1430 -print -quit)"
  if [[ -z "$recent" && -s "$database" ]]; then
    # The lock keeps this apart from a database update (container-start.sh).
    flock "$database.lock" node --no-turbofan -r tsx/cjs scripts/backup-db.ts \
      || printf '[backup] FAILED: no snapshot was taken. Trying again in an hour.\n' >&2
  fi
  sleep 3600
done
