#!/usr/bin/env bash
# shellcheck shell=bash
#
# Shared by both halves of setup.sh: messages, questions, running a noisy
# command quietly, and settings files. Sourced, never executed. Keep it working
# with bash 3.2, the version macOS ships.

if [[ -t 1 && "$(tput colors 2>/dev/null || echo 0)" -ge 8 ]]; then
  C_RESET="$(tput sgr0)" C_BOLD="$(tput bold)"
  C_RED="$(tput setaf 1)" C_GREEN="$(tput setaf 2)" C_YELLOW="$(tput setaf 3)"
else
  C_RESET="" C_BOLD="" C_RED="" C_GREEN="" C_YELLOW=""
fi

say()     { printf '%s\n' "$*"; }
heading() { printf '\n%s%s%s\n' "$C_BOLD" "$*" "$C_RESET"; }
note()    { printf '  %sNote:%s %s\n' "$C_YELLOW" "$C_RESET" "$*"; }
die() {
  printf '\n%sSetup stopped.%s %s\n' "$C_RED" "$C_RESET" "$*" >&2
  EXPLAINED=1
  exit 1
}

# ---------------------------------------------------------------------------
# Leaving
# ---------------------------------------------------------------------------

EXPLAINED="" # set once a failure has been explained to the reader
FAILED_AT=""
WORK_DIR="$(mktemp -d)"
LOG_FILE="setup.log"
exec 3>&1 4>&2 # the screen; see finish

finish() {
  local status=$?
  # Ctrl-C can end setup inside a step whose output goes to the log. What
  # follows, such as a new password, has to reach the screen.
  exec 1>&3 2>&4
  stop_clock
  rm -rf "$WORK_DIR"
  # Whatever happens after the owner's account was made, its password must not
  # be lost with it.
  show_login
  if (( status != 0 )) && [[ -z "$EXPLAINED" ]]; then
    printf '\n%sSetup stopped before it was finished%s%s. It is safe to run ./setup.sh again.\n' \
      "$C_RED" "$C_RESET" "${FAILED_AT:+ (at $FAILED_AT)}" >&2
    say_if_offline >&2
  fi
}
say_if_offline() { :; } # server.sh knows how to find out
trap finish EXIT
trap 'FAILED_AT="${BASH_SOURCE[0]##*/}:$LINENO"' ERR
# Docker handles Ctrl-C by itself and then reports an ordinary failure. Without
# this, setup would go on from there: build once more, or undo the update.
trap 'exit 130' INT

# ---------------------------------------------------------------------------
# Running things
# ---------------------------------------------------------------------------

CLOCK_PID=""

start_clock() {
  local label="$1" since=$SECONDS
  if [[ ! -t 1 ]]; then
    printf '  %s...\n' "$label"
    return
  fi
  (
    while true; do
      printf '\r  %s... %d:%02d ' "$label" $(((SECONDS - since) / 60)) $(((SECONDS - since) % 60))
      sleep 1
    done
  ) &
  CLOCK_PID=$!
}

stop_clock() {
  [[ -n "$CLOCK_PID" ]] || return 0
  # KILL, because bash prints an internal error when TERM reaches a background
  # shell that has only just started.
  kill -KILL "$CLOCK_PID" 2>/dev/null || true
  wait "$CLOCK_PID" 2>/dev/null || true
  CLOCK_PID=""
  printf '\r\033[K'
}

result() { printf '  %s: %s%s%s\n' "$1" "$2" "$3" "$C_RESET"; }

# quietly <label> <command...>: one line on screen, the details in setup.log.
# When the command fails, the end of its output is shown and its status is
# returned.
#
# A function passed to this must write `|| return 1` after each command that
# matters: bash ignores `set -e` inside a function whose result is checked.
quietly() {
  local label="$1" status=0
  shift
  printf '\n=== %s\n' "$label" >>"$LOG_FILE"
  LOG_START=$(($(wc -c <"$LOG_FILE") + 1))
  start_clock "$label"
  "$@" >>"$LOG_FILE" 2>&1 </dev/null || status=$?
  stop_clock
  if ((status == 0)); then
    result "$label" "$C_GREEN" "done"
  else
    result "$label" "$C_RED" "failed"
    step_output | tr -d '\r' | grep . | tail -n 15 | sed 's/^/    | /' || true
    say "    (more in $PWD/$LOG_FILE)"
  fi
  return "$status"
}

# twice <command...>: downloads can fail over a moment's trouble.
twice() {
  "$@" && return 0
  printf '\nThat failed. Trying once more.\n\n'
  sleep 15
  "$@"
}

# What the last quiet step wrote.
step_output() { tail -c "+$LOG_START" "$LOG_FILE"; }

# Lets a failed or half-finished run be told apart from this one.
start_log() {
  (umask 077 && : >"$LOG_FILE")
}

# ---------------------------------------------------------------------------
# Questions
# ---------------------------------------------------------------------------

# ask <question> <suggestion> <check...>: puts the answer in REPLY. The check
# may tidy REPLY up; when it returns 1 it has said what is wrong, and the
# question is asked again.
ask() {
  local question="$1" suggestion="$2" ended=""
  shift 2
  while true; do
    read -r -p "  $question${suggestion:+ [$suggestion]}: " REPLY || ended=1
    [[ -z "$ended" ]] || printf '\n'
    REPLY="${REPLY:-$suggestion}"
    if "$@"; then return 0; fi
    # Without a terminal there is nobody to ask again.
    [[ -z "$ended" ]] || die "It needs an answer to: $question"
  done
}

ask_yes_no() {
  # ask_yes_no <question> <Y|N>: 0 for yes, 1 for no
  local answer hint="[y/N]"
  [[ "$2" == Y ]] && hint="[Y/n]"
  read -r -p "  $1 $hint: " answer || printf '\n'
  [[ "${answer:-$2}" =~ ^[Yy] ]]
}

check_choice() {
  # check_choice <highest number>
  [[ "$REPLY" =~ ^[0-9]{1,3}$ ]] && ((10#$REPLY >= 1 && 10#$REPLY <= $1)) && return 0
  say "  Please type a number from 1 to $1."
  return 1
}

# The same rules as userCreateSchema (lib/validation/users.ts), which has the
# last word. Checked here too, so a typo shows up now instead of at the end.
check_email() {
  local pattern="^[A-Za-z0-9_'+.-]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$"
  [[ "$REPLY" =~ $pattern && "$REPLY" != .* && "$REPLY" != *..* && ${#REPLY} -le 200 ]] && return 0
  say "  That does not look like an email address, such as name@example.com."
  return 1
}

random_text() {
  # Without 0/O and 1/l/I, because people copy this by hand.
  head -c 2048 /dev/urandom | LC_ALL=C tr -dc 'A-HJ-NP-Za-km-z2-9' | cut -c "1-$1"
}

# ---------------------------------------------------------------------------
# The owner's account (scripts/lib/owner-account.ts does the work)
# ---------------------------------------------------------------------------

# The emails that "owner-account.ts show" prints, without anything a library may
# have to say.
only_owners() { sed -n 's/^owner: //p'; }

OWNER_EMAIL=""
OWNER_PASSWORD=""
PASSWORD_WAS_MADE_UP=""
LOGIN_URL="" # set while there is a login to show

ask_password() {
  local again
  set +x # a trace of this script must not show the password
  while true; do
    IFS= read -r -s -p "  Password, 8 characters or more [Enter: make one for me]: " OWNER_PASSWORD || true
    printf '\n'
    if [[ -z "$OWNER_PASSWORD" ]]; then
      OWNER_PASSWORD="$(random_text 16)"
      PASSWORD_WAS_MADE_UP=1
      return 0
    fi
    if ((${#OWNER_PASSWORD} < 8 || ${#OWNER_PASSWORD} > 200)); then
      say "  Please use 8 to 200 characters."
      continue
    fi
    IFS= read -r -s -p "  The same password again: " again || true
    printf '\n'
    [[ "$OWNER_PASSWORD" == "$again" ]] && return 0
    say "  Those two were different. Please try again."
  done
}

ask_owner() {
  # ask_owner <suggested email>
  local suggestion="$1"
  REPLY="$suggestion"
  check_email >/dev/null || suggestion=""
  heading "Your owner account"
  say "  You log in with it to edit the site and to make accounts for others."
  ask "Email" "$suggestion" check_email
  OWNER_EMAIL="$REPLY"
  ask_password
}

# Kept until it has been shown, which happens even if a later step fails.
remember_login() { LOGIN_URL="$1"; }

show_login() {
  [[ -n "$LOGIN_URL" ]] || return 0
  heading "Your login"
  say "  Page:      $LOGIN_URL"
  say "  Email:     $OWNER_EMAIL"
  if [[ -n "$PASSWORD_WAS_MADE_UP" ]]; then
    say "  Password:  $C_BOLD$OWNER_PASSWORD$C_RESET   (write it down: it is not shown again)"
  else
    say "  Password:  the one you chose"
  fi
  LOGIN_URL=""
}

# ---------------------------------------------------------------------------
# Settings files
# ---------------------------------------------------------------------------

env_value() {
  # env_value <file> <key>: with or without quotes
  sed -n -e "s/^$2=\"\(.*\)\"\$/\1/p" -e t -e "s/^$2='\(.*\)'\$/\1/p" -e t -e "s/^$2=\(.*\)\$/\1/p" "$1" | tail -n 1
}

set_env_value() {
  # set_env_value <file> <key> <value>: in place, so it stays under its comment
  local file="$1" key="$2" value="$3" line found=""
  (
    umask 077
    while IFS= read -r line || [[ -n "$line" ]]; do
      if [[ "$line" == "$key="* ]]; then
        line="$key=\"$value\""
        found=1
      fi
      printf '%s\n' "$line"
    done <"$file" >"$file.tmp"
    [[ -n "$found" ]] || printf '%s="%s"\n' "$key" "$value" >>"$file.tmp"
  )
  mv "$file.tmp" "$file"
}

random_secret() { head -c 32 /dev/urandom | base64; }
