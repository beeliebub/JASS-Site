#!/usr/bin/env bash
# shellcheck shell=bash
#
# The "my own computer" half of setup.sh: from a fresh checkout to a running
# development site with a login. Safe to run again: it never touches existing
# settings or content. Sourced by setup.sh.
#
# Node is started with --no-turbofan, and npm install retried without the JIT,
# because of the crash described in CLAUDE.md under "Known environment issue".

prisma() { node --no-turbofan node_modules/prisma/build/index.js "$@"; }
run_script() { node --no-turbofan -r tsx/cjs "$@"; }
install_dependencies() { npm install || NODE_OPTIONS=--jitless npm install; }

check_node() {
  # What Prisma accepts ("engines" in node_modules/prisma/package.json).
  node -e '
    const [major, minor] = process.versions.node.split(".").map(Number);
    process.exit(major >= 24 || (major === 22 && minor >= 12) || (major === 20 && minor >= 19) ? 0 : 1);
  ' 2>/dev/null && return 0
  die "Working on the site needs a recent Node.js. Install the version marked LTS from https://nodejs.org, then run ./setup.sh again."
}

write_dev_settings() {
  [[ ! -f .env ]] || return 0
  (umask 077 && cp .env.example .env.new && chmod 600 .env.new)
  set +x # a trace of this script must not show the secret
  set_env_value .env.new AUTH_SECRET "$(random_secret)"
  mv .env.new .env
}

run_local_dev() {
  local database is_new="" owners
  # Files made by root would get in the way of every later npm command.
  [[ "$EUID" -ne 0 || -z "${SUDO_USER:-}" ]] || die "Run ./setup.sh without sudo for this."
  check_node
  start_log
  write_dev_settings
  database="$(env_value .env DATABASE_URL)"
  [[ "$database" == file:?* ]] || die "DATABASE_URL in .env has to look like this: DATABASE_URL=\"file:./prisma/dev.db\""
  database="${database#file:}"
  [[ -s "$database" ]] || is_new=1
  [[ -z "$is_new" ]] || ask_owner "owner@example.com"

  heading "Preparing the site"
  quietly "Installing packages" install_dependencies || die "The packages could not be installed, for the reason above."
  quietly "Preparing the database" prisma generate || die "The database code could not be generated, for the reason above."
  quietly "Updating the database" prisma migrate deploy || die "The database could not be updated, for the reason above."
  if [[ -n "$is_new" ]]; then
    quietly "Adding the starting content" run_script prisma/seed.ts || die "The starting content could not be added, for the reason above."
  else
    quietly "Checking the required pages" run_script prisma/seed.ts || true
  fi

  owners="$(run_script scripts/lib/owner-account.ts show 2>>"$LOG_FILE" | only_owners)" || die "The accounts could not be read; see $LOG_FILE."
  if [[ -z "$owners" ]]; then
    [[ -n "$OWNER_EMAIL" ]] || ask_owner "owner@example.com"
    printf '%s' "$OWNER_PASSWORD" | run_script scripts/lib/owner-account.ts create "$OWNER_EMAIL" \
      || die "The owner's account could not be created, for the reason above."
    remember_login "http://localhost:3000/login"
    show_login
  fi

  heading "Ready"
  say "  Start the site any time with: npm run dev"
  if ask_yes_no "Start it now?" Y; then
    rm -rf "$WORK_DIR" # exec skips the clean-up on exit
    exec npm run dev
  fi
}
