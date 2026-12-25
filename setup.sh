#!/usr/bin/env bash
#
# Sets up the JASS site, and is the only command needed to look after it.
#
#   On a server           installs the site. Run it again to update the site, set
#                         a new password, go back to a backup or change the
#                         address.
#   On your own computer  prepares everything for working on the site and starts
#                         it at http://localhost:3000.
#
# It asks a few questions; Enter picks the suggested answer.

set -Eeuo pipefail

DEFAULT_DOMAIN="justasimpleserver.net" # also the placeholder in Caddyfile

usage() {
  cat <<'USAGE'
Usage: ./setup.sh [--mode server|local] [--domain example.com]

Without options it asks what it needs to know.

  --mode server   install the site on this server, or look after it
  --mode local    set up this computer for working on the site
  --domain NAME   the website address, instead of asking for it
  --help          show this text
USAGE
}

# Which of the two this most likely is. Only decides what Enter picks.
likely_mode() {
  if [[ -f .env ]]; then
    echo local
  elif [[ "$(uname -s)" == Linux && (-n "${SSH_CONNECTION:-}" || -z "${DISPLAY:-}${WAYLAND_DISPLAY:-}") ]]; then
    echo server
  else
    echo local
  fi
}

choose_mode() {
  local suggestion=1
  [[ "$(likely_mode)" == server ]] || suggestion=2
  heading "JASS setup"
  say "  1) This is a server: put the site online"
  say "  2) This is my own computer: work on the site"
  ask "Choice" "$suggestion" check_choice 2
  [[ "$REPLY" == 1 ]] && MODE=server || MODE=local
}

become_root() {
  [[ "$EUID" -ne 0 ]] || return 0
  command -v sudo >/dev/null || die "Setup needs administrator rights. Log in as root and run it again."
  sudo -n true 2>/dev/null \
    || say "Setup needs administrator rights. If it asks for a password, use the one for this server."
  rm -rf "$WORK_DIR" # exec skips the clean-up on exit
  exec sudo -- bash setup.sh --mode server ${SETUP_DOMAIN:+--domain "$SETUP_DOMAIN"}
}

main() {
  MODE=""
  SETUP_DOMAIN=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --mode=* | --domain=*) set -- "${1%%=*}" "${1#*=}" "${@:2}" ;;
      --mode | --domain)
        [[ $# -ge 2 ]] || { usage >&2; exit 1; }
        [[ "$1" == --mode ]] && MODE="$2" || SETUP_DOMAIN="$2"
        shift 2
        ;;
      -h | --help) usage; exit 0 ;;
      *) usage >&2; exit 1 ;;
    esac
  done
  [[ "$MODE" == "" || "$MODE" == server || "$MODE" == local ]] || { usage >&2; exit 1; }

  cd "$(dirname "${BASH_SOURCE[0]}")"
  # shellcheck source=scripts/lib/common.sh
  source scripts/lib/common.sh

  if [[ -z "$MODE" ]]; then
    # Settings for a live site exist only where setup has installed one.
    if [[ -f .env.production ]]; then MODE=server; else choose_mode; fi
  fi

  if [[ "$MODE" == local ]]; then
    # shellcheck source=scripts/lib/local-dev.sh
    source scripts/lib/local-dev.sh
    run_local_dev
  else
    become_root
    # shellcheck source=scripts/lib/server.sh
    source scripts/lib/server.sh
    if [[ -n "$SETUP_DOMAIN" ]]; then
      REPLY="$SETUP_DOMAIN"
      check_domain || die "Run ./setup.sh again with a different address."
      SETUP_DOMAIN="$REPLY"
    fi
    run_server "$SETUP_DOMAIN"
  fi
}

# On one line with exit: an update replaces this file while it is running, and
# bash must not read on in the new one.
main "$@"; exit
