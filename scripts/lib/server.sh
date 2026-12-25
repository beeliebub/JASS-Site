#!/usr/bin/env bash
# shellcheck shell=bash
#
# The server half of setup.sh: installs the site and looks after it from then
# on. Sourced by setup.sh, which restarts itself as root first.
#
# Installing and updating are the same steps. Each looks at what is already
# there, so running setup again after a failure, or just to be sure, is safe.
#
# What it leaves behind: Docker running the two containers of
# docker-compose.yml, Caddy in front of them on ports 80 and 443, and in this
# folder .env.production (settings), data/ (everything the site stores) and
# setup.log.

# Contains the process number of the running setup. Not in /run/lock, where every
# user of the server can write, because setup acts on it as root.
SETUP_LOCK="/run/jass-setup.lock"
ENV_FILE=".env.production"
DATABASE="data/db/dev.db"
RESTORED="$DATABASE.restored" # tells scripts/container-start.sh that a backup took its place
RUNNING_VERSION="data/running-version" # the commit the running site was built from
# The commit to return to. Exists only while a new version has yet to prove
# itself, and is a file so that a lost connection does not take it along.
WAY_BACK="data/way-back"
UNFINISHED="data/unfinished" # exists until an installation or update has done its last step
IMAGE="jass-web"             # as in docker-compose.yml
# The same code has to give the same image. By default Docker adds a record with
# the time of the build, so each build gets a new id. Compose sees that nothing
# changed and keeps the container, while the image it runs loses its name and is
# deleted. The next update would then have nothing to go back to.
export BUILDX_NO_DEFAULT_ATTESTATIONS=1
TEMPORARY_NAME='[0-9a-f]{12}_' # what Compose puts in front of a name while it replaces that container
CADDYFILE="/etc/caddy/Caddyfile"
CADDY_BEGIN="# --- JASS site, written by ./setup.sh. Changes between these two lines are lost. ---"
CADDY_END="# --- end of the JASS site ---"
CADDY_FAILED="Caddy, which receives the visitors, does not work with these settings, for the reason above."
CADDY_SETTINGS_NOW="Its settings are as they were before."
AFTER_GOING_BACK="Nothing was lost."
NEW_KEY="If you use the wiki assistant, make a new key for it under Admin > Wiki assistant: a backup does not bring the old ones back."

DOMAIN=""
MC_HOST=""
MC_PORT=""
FILES_OWNER="$(stat -c %U .)" # whoever cloned the site; root should not own their files
RESTORE_FROM=""
START_EMPTY=""
OLD_CONTAINERS=()
KEEP_CADDYFILE=""
REACH_ADVICE="" # why visitors cannot reach the site yet; empty when they can
BACKUP_PROBLEM=""
WARNINGS=()

run_server() {
  # run_server <domain given on the command line, or empty>
  local new_domain="$1" action=install
  check_operating_system
  become_the_only_one
  start_log
  chown "$FILES_OWNER" "$LOG_FILE"
  finish_replacing_database
  load_settings
  # The new version of an update that was cut off works after all. Undoing it
  # later would throw away everything that was changed on the site since.
  if [[ -f "$WAY_BACK" ]] && web_is_healthy && ! runs_previous_version; then rm -f "$WAY_BACK"; fi

  if [[ -f "$ENV_FILE" && -s "$DATABASE" ]]; then
    if [[ -n "${JASS_CONTINUE_UPDATE:-}" ]]; then
      action=update
    elif [[ -z "$DOMAIN" ]]; then
      heading "The website address in $ENV_FILE could not be read"
      action=address
    elif [[ -n "$new_domain" && "$new_domain" != "$DOMAIN" ]]; then
      action=address
    else
      choose_action
      action="$REPLY"
    fi
  fi

  case "$action" in
    install | update)
      get_latest_version "$action"
      check_server
      ask_everything "$action"
      set_up
      ;;
    password) change_owner_password ;;
    restore)
      choose_backup
      check_chosen_backup
      confirm_backup
      restore_chosen_backup
      ;;
    address)
      change_address "$new_domain"
      ;;
  esac
}

# For whoever stops setup and does not mean to run it again soon. The site may be
# stopped at that moment, and then Docker does not start it after a reboot either.
say_if_offline() {
  [[ ! -f "$RUNNING_VERSION" ]] || web_is_healthy 2>/dev/null || say "The site may be offline until you do."
}

# Two runs at the same time would undo each other's work. But one whose
# connection was lost can go unnoticed for hours, waiting for an answer nobody
# can give anymore. So this one may take over, which is safe because every step
# can be cut off and done again.
become_the_only_one() {
  local other group
  # A run that restarted itself to continue an update still has the lock.
  [[ -z "${JASS_CONTINUE_UPDATE:-}" || ! -e /proc/self/fd/8 ]] || return 0
  exec 8<>"$SETUP_LOCK"
  # Commands that setup started hold the lock too, and may live a moment longer.
  if ! flock --timeout 3 8; then
    other="$(<"$SETUP_LOCK")"
    if [[ "$(tr '\0' ' ' 2>/dev/null <"/proc/${other:-0}/cmdline")" == *setup.sh* ]]; then
      heading "Setup is already running on this server"
      say "  Perhaps that is your own run, in a connection that was lost. It is safe to stop it."
      ask_yes_no "Stop it and continue here?" Y || die "Nothing was changed. Run ./setup.sh again when the other run has finished."
      # Empty when it has ended in the meantime.
      group="$(ps -o pgid= -p "$other" | tr -d ' ')" || group=""
      if [[ -n "$group" ]]; then
        # What a lost connection does to it, once the server notices. CONT,
        # because it does not notice anything while it is suspended (Ctrl-Z).
        kill -HUP -- "-$group" 2>/dev/null || true
        kill -CONT -- "-$group" 2>/dev/null || true
      fi
    fi
    quietly "Waiting for the other run to stop" flock --timeout 300 8 \
      || die "The other run does not stop. Restart this server, then run ./setup.sh again."
  fi
  printf '%s\n' "$$" >"$SETUP_LOCK"
}

choose_action() {
  local last_backup
  heading "The site is installed here: https://$DOMAIN"
  last_backup="$(newest_backup 'dev-*.db')"
  if [[ -f "$UNFINISHED" ]]; then
    note "the last installation or update did not finish. Choose 1 to do that now."
  elif ! web_is_healthy && ! curl -fs -o /dev/null --max-time 5 http://127.0.0.1:3000/; then
    # Asked twice, because after a reboot the site answers some seconds before
    # Docker calls it healthy. An interrupted restore leaves it stopped, too.
    note "the site is not running at the moment. Choose 1 to have that repaired."
  elif [[ -z "$last_backup" ]]; then
    note "there is no daily backup. Choose 1 to have that repaired."
  elif (($(date +%s) - $(backup_time "$last_backup") > 2 * 86400)); then
    note "the last daily backup is from $(backup_date "$last_backup"). Choose 1 to have that repaired."
  fi
  say "  1) Update it to the latest version"
  say "  2) Set a new password for an owner or developer"
  say "  3) Go back to a backup"
  say "  4) Change the website address or the Minecraft address"
  ask "Choice" 1 check_choice 4
  case "$REPLY" in
    1) REPLY=update ;;
    2) REPLY=password ;;
    3) REPLY=restore ;;
    4) REPLY=address ;;
  esac
}

# ---------------------------------------------------------------------------
# Before anything changes
# ---------------------------------------------------------------------------

check_operating_system() {
  local family
  family="$(. /etc/os-release 2>/dev/null && printf ' %s %s ' "${ID:-}" "${ID_LIKE:-}")" || family=""
  [[ "$family" == *" debian "* || "$family" == *" ubuntu "* ]] \
    || die "The site can only be installed on an Ubuntu or Debian server."
  [[ -d /run/systemd/system ]] \
    || die "This server does not run systemd, which starts the site again after a reboot."
}

as_files_owner() {
  if [[ "$FILES_OWNER" == root ]]; then
    "$@"
  else
    runuser -u "$FILES_OWNER" -- env HOME="$(getent passwd "$FILES_OWNER" | cut -d: -f6)" "$@"
  fi
}

current_version() { as_files_owner git rev-parse HEAD 2>/dev/null || true; }

get_latest_version() {
  # get_latest_version <install|update>
  # The run that downloaded a new version restarts setup to continue with it.
  [[ -z "${JASS_CONTINUE_UPDATE:-}" ]] || return 0
  # Not a git checkout, or one that was put on a fixed version.
  if ! as_files_owner git rev-parse '@{upstream}' >/dev/null 2>&1; then
    [[ "$1" == install ]] || note "this folder does not follow a repository, so there is no newer version to look for."
    return 0
  fi

  local before
  before="$(current_version)"
  if ! quietly "Looking for a newer version" as_files_owner env GIT_TERMINAL_PROMPT=0 git fetch; then
    if step_output | grep -F 'could not read Username' >/dev/null; then
      say "  The repository is private. How this server gets access to it: docs/DEPLOYMENT.md, \"A private repository\"."
    fi
    # Without a newer version there is still a site to install, to repair, or to
    # put back as it was before an update that was cut off.
    if [[ "$1" == update && ! -f "$WAY_BACK" ]] && web_is_healthy; then
      die "The latest version could not be downloaded, for the reason above. Nothing was changed."
    fi
    note "continuing without it, with what is already on this server."
    return 0
  fi
  as_files_owner git merge --ff-only '@{upstream}' >>"$LOG_FILE" 2>&1 || replace_changed_files
  if [[ "$(current_version)" == "$before" ]]; then
    [[ "$1" == install ]] || say "  This is the latest version. Setup checks everything, and repairs what needs it."
    return 0
  fi
  rm -rf "$WORK_DIR" # exec skips the clean-up on exit
  JASS_CONTINUE_UPDATE=1 exec bash setup.sh --mode server ${SETUP_DOMAIN:+--domain "$SETUP_DOMAIN"}
}

# Someone edited files of the site on this server, or the history of the
# repository was rewritten. Git cannot sort that out by itself, and whoever runs
# setup should not have to.
replace_changed_files() {
  local copy
  copy="before-update-$(date +%Y%m%d-%H%M%S)"
  heading "The files in this folder are not the ones that were downloaded"
  as_files_owner git status --short --untracked-files=no | sed 's/^/  /'
  say "  An update has to replace them. This is about the site's program only: its content,"
  say "  settings and backups stay as they are. Git keeps the old files as '$copy'."
  ask_yes_no "Replace them with the latest version?" Y || die "Nothing was changed."
  quietly "Putting the latest version in place" put_latest_version_in_place "$copy" \
    || die "The latest version could not be put in place, for the reason above."
}

put_latest_version_in_place() {
  local changes
  changes="$(as_files_owner git stash create)" || return 1
  as_files_owner git branch "$1" "${changes:-HEAD}" || return 1
  as_files_owner git reset --hard || return 1
  # Unlike --hard, this stops when a file that git does not know is in the way.
  as_files_owner git reset --keep '@{upstream}'
}

port_user() {
  # port_user <port>: the program or container that uses it, or nothing
  local program
  program="$(ss -Hltnp "sport = :$1" | sed -n 's/.*users:(("\([^"]*\)".*/\1/p' | sort -u | paste -sd ' ' -)"
  if [[ "$program" == docker-proxy ]]; then
    program="$(docker ps --filter "publish=$1" --format '{{.Names}}')"
  fi
  printf '%s' "$program"
}

claim_web_port() {
  local port="$1" program
  program="$(port_user "$port")"
  [[ -n "$program" && "$program" != caddy ]] || return 0
  if systemctl is-active --quiet "$program" \
    && ask_yes_no "$program is using port $port, which the site needs. Turn $program off for good?" N; then
    quietly "Turning off $program" systemctl disable --now "$program" && return 0
  fi
  die "Port $port is in use by '$program', and the site needs it to receive visitors. Turn that program off, then run ./setup.sh again."
}

free_disk() { df -Pm . /var/lib | awk 'NR > 1 && (min == "" || $4 < min) { min = $4 } END { print min }'; }

check_server() {
  local needed_disk=6000 free_memory user old
  [[ ! -s "$DATABASE" ]] || needed_disk=3000
  if (($(free_disk) < needed_disk)) && command -v docker >/dev/null; then
    # An update only cleans up once it has worked, so failed ones pile up.
    quietly "Making room on the disk" remove_leftovers || true
  fi
  (($(free_disk) >= needed_disk)) \
    || die "This server has only $(free_disk) MB of free disk space, and setup needs $needed_disk MB. Remove something large, then run ./setup.sh again."

  free_memory="$(awk '/^(MemAvailable|SwapFree):/ { sum += $2 } END { print int(sum / 1024) }' /proc/meminfo)"
  if ((free_memory < 1600)); then
    note "this server has $free_memory MB of free memory, and building the site takes about 1600 MB."
    say "  If that step fails, stop the Minecraft server for a few minutes and run ./setup.sh again."
  fi

  find_old_containers
  claim_web_port 80
  claim_web_port 443
  user="$(port_user 3000)"
  [[ ! "$user" =~ ^($TEMPORARY_NAME)?jass-web-1$ ]] || user=""
  for old in "${OLD_CONTAINERS[@]}"; do
    [[ "$user" != "$old" ]] || user=""
  done
  [[ -z "$user" ]] || die "Port 3000 is in use by '$user', and the site needs it inside this server. Turn that program off, then run ./setup.sh again."
}

remove_leftovers() {
  docker image prune --force --filter label=com.docker.compose.project=jass || true
  docker builder prune --force --all
}

# Containers of this site that another folder or an older setup started. They
# keep running after their folder is deleted, and hold on to port 3000.
find_old_containers() {
  command -v docker >/dev/null || return 0
  local lines line name project folder asked=""
  # shellcheck disable=SC2016 # $c belongs to Docker's template language
  mapfile -t lines < <(
    docker ps --all --quiet 2>/dev/null | xargs --no-run-if-empty docker inspect --format \
      '{{$c := .}}{{range .Config.Env}}{{if eq . "DATABASE_URL=file:/app/data/dev.db"}}{{slice $c.Name 1}}|{{index $c.Config.Labels "com.docker.compose.project"}}|{{index $c.Config.Labels "com.docker.compose.project.working_dir"}}{{end}}{{end}}' \
      | grep .
  )
  for line in "${lines[@]}"; do
    IFS='|' read -r name project folder <<<"$line"
    [[ "$project" != jass || "$folder" != "$PWD" ]] || continue
    if [[ "$folder" != "$PWD" && "$folder" != "$asked" && -f "$folder/docker-compose.yml" ]]; then
      heading "The site already runs on this server, from $folder"
      say "  To update that one, stop here and run ./setup.sh in that folder instead."
      say "  Otherwise this folder takes over. $folder keeps its content, but is no longer used."
      ask_yes_no "Let this folder take over?" N || die "Nothing was changed."
      asked="$folder"
    fi
    OLD_CONTAINERS+=("$name")
  done
}

# ---------------------------------------------------------------------------
# Questions. All of them come before the first change, so nobody has to sit and
# wait for the next one.
# ---------------------------------------------------------------------------

# What the checks refuse stays empty, and is asked for again: people edit this
# file by hand, and these values end up in the settings of Caddy.
load_settings() {
  [[ -f "$ENV_FILE" ]] || return 0
  REPLY="$(env_value "$ENV_FILE" AUTH_URL)"
  REPLY="${REPLY#*://}"
  REPLY="${REPLY%%[:/]*}"
  if check_domain >/dev/null; then DOMAIN="$REPLY"; fi
  REPLY="$(env_value "$ENV_FILE" MC_SERVER_HOST):$(env_value "$ENV_FILE" MC_SERVER_PORT)"
  if check_minecraft_address >/dev/null; then
    MC_HOST="${REPLY%:*}"
    MC_PORT="${REPLY#*:}"
  fi
}

check_domain() {
  local label='[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?'
  # People paste the whole address from their browser.
  REPLY="${REPLY,,}"
  REPLY="${REPLY#*://}"
  REPLY="${REPLY%%/*}"
  # Caddyfile adds the www. address by itself.
  [[ "$REPLY" != www.*.* ]] || REPLY="${REPLY#www.}"
  [[ "$REPLY" =~ ^$label(\.$label)+$ && ! "$REPLY" =~ ^[0-9.]+$ ]] && return 0
  say "  That is not a website address, such as example.com. Letters, digits, dots and hyphens only."
  return 1
}

check_minecraft_address() {
  local host="${REPLY%%:*}" port=25565
  [[ "$REPLY" != *:* ]] || port="${REPLY#*:}"
  if [[ "$host" == localhost || "$host" == 127.* ]]; then
    say "  Use the address players type in. The site runs in a container, where '$host' is the container itself."
    return 1
  fi
  if [[ "$host" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ && "$port" =~ ^[0-9]{1,5}$ ]] \
    && ((10#$port >= 1 && 10#$port <= 65535)); then
    REPLY="$host:$((10#$port))"
    return 0
  fi
  say "  That is not a server address, such as play.example.com or play.example.com:25566."
  return 1
}

ask_addresses() {
  # ask_addresses <suggested domain>
  ask "Website address" "$1" check_domain
  DOMAIN="$REPLY"
  ask_minecraft_address
}

ask_minecraft_address() {
  local current="${MC_HOST:-$DOMAIN}"
  [[ -z "$MC_PORT" || "$MC_PORT" == 25565 ]] || current="$current:$MC_PORT"
  ask "Minecraft server address" "$current" check_minecraft_address
  MC_HOST="${REPLY%:*}"
  MC_PORT="${REPLY#*:}"
}

ask_everything() {
  if [[ "$1" == install ]]; then
    heading "Installing the JASS site on this server"
    say "  Answer a few questions; the rest takes 5 to 10 minutes and needs no attention."
    say "  Press Enter to use the suggestion in [brackets]."
  fi
  if [[ ! -s "$DATABASE" ]] && [[ -n "$(newest_backup '*.db')" ]]; then
    ask_what_to_do_with_backups
  fi
  if [[ "$1" == install && -z "$SETUP_DOMAIN" ]]; then
    ask_addresses "${DOMAIN:-$DEFAULT_DOMAIN}"
  elif [[ "$1" == install || -z "$MC_HOST" ]]; then
    DOMAIN="${SETUP_DOMAIN:-$DOMAIN}"
    ask_minecraft_address
  fi
  if [[ ! -s "$DATABASE" && -z "$RESTORE_FROM" ]]; then
    ask_owner "owner@$DOMAIN"
  fi
  ask_about_caddyfile
}

ask_what_to_do_with_backups() {
  heading "There is no database here, but there are backups of one"
  say "  1) Go back to one of the backups"
  say "  2) Start with an empty site (the backups are moved to data/old-backups)"
  ask "Choice" 1 check_choice 2
  if [[ "$REPLY" == 1 ]]; then choose_backup; else START_EMPTY=1; fi
}

# ---------------------------------------------------------------------------
# Installing and updating
# ---------------------------------------------------------------------------

set_up() {
  heading "Setting up https://$DOMAIN"
  if ! everything_installed; then
    quietly "Installing Docker and Caddy" twice without_questions install_software \
      || die "The software the site needs could not be installed, for the reason above."
  elif is_from_apt caddy; then
    quietly "Updating Caddy" without_questions update_caddy \
      || WARNINGS+=("Caddy, which receives the visitors, could not be updated. The next ./setup.sh tries again.")
  fi
  install -d -m 700 -o "$FILES_OWNER" data # the database holds password hashes
  : >"$UNFINISHED"
  install -d data/db
  # Theirs too, so that they can download copies and put them back over SFTP.
  install -d -o "$FILES_OWNER" data/backups data/uploads
  write_settings
  try_installed_version
  remember_running_version
  if ! quietly "Building the site (this takes a few minutes)" build_image; then
    explain_failed_build
  fi
  start_new_version
  quietly "Setting up HTTPS (Caddy)" configure_caddy || die "$CADDY_FAILED $CADDY_SETTINGS_NOW Run ./setup.sh again to retry."
  # Only if there is a firewall. Switching one on would cut off whatever else
  # this server offers and setup does not know about, the Minecraft server first.
  if [[ "$(LC_ALL=C ufw status 2>/dev/null)" == *"Status: active"* ]]; then
    quietly "Letting visitors through the firewall" open_firewall \
      || WARNINGS+=("The firewall on this server could not be changed. It has to let ports 80 and 443 through.")
  fi
  check_required_pages
  ensure_owner
  check_reachable
  check_backups
  quietly "Cleaning up" clean_up || true
  rm -f "$UNFINISHED"
  show_summary
}

docker_is_complete() { docker compose version && docker buildx version; }

everything_installed() {
  { docker_is_complete && command -v caddy && command -v curl; } >/dev/null 2>&1
}

# Settings somebody changed on this server have to stay.
KEEP_SETTINGS=(--force-confdef --force-confold)

# without_questions <command...>: for everything that calls apt, as Docker's own
# script does too. The lock timeout: a new server is often still installing its
# first updates. And needrestart would otherwise restart other services, such as
# Minecraft.
without_questions() {
  printf 'DPkg::Lock::Timeout "600";\nAcquire::Retries "3";\nDPkg::Options { "%s"; "%s"; };\n' \
    "${KEEP_SETTINGS[@]}" >"$WORK_DIR/apt.conf"
  local -x APT_CONFIG="$WORK_DIR/apt.conf" DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1
  "$@"
}

# Also a program whose update was cut off, which leaves it "unpacked" for example.
is_from_apt() {
  [[ "$(dpkg-query -W -f='${db:Status-Status}' "$1" 2>/dev/null)" != @(|not-installed|config-files) ]]
}

# An installation that was cut off, by this script or by anything else, has to be
# finished first: until then apt refuses everything.
finish_installations() {
  dpkg "${KEEP_SETTINGS[@]}" --configure -a || true
  apt-get install -y --fix-broken --no-remove || true
}

CADDY_SOURCE=/etc/apt/sources.list.d/caddy-stable.list

# Written anew before every update, because an upgrade of Ubuntu switches such
# sources off. Then only this one is read, and strictly: apt passes over a source
# it cannot read, and would call the old Caddy the newest there is.
read_caddy_source() {
  local url=https://dl.cloudsmith.io/public/caddy/stable
  local key=/usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL --retry 3 "$url/gpg.key" -o "$WORK_DIR/caddy.key" || return 1
  curl -fsSL --retry 3 "$url/debian.deb.txt" -o "$WORK_DIR/caddy.list" || return 1
  gpg --batch --yes --dearmor -o "$key" "$WORK_DIR/caddy.key" || return 1
  chmod 644 "$key" && install -m 644 "$WORK_DIR/caddy.list" "$CADDY_SOURCE" || return 1
  apt-get update -o Dir::Etc::SourceList="$CADDY_SOURCE" -o Dir::Etc::SourceParts=- \
    -o APT::Get::List-Cleanup=0 -o APT::Update::Error-Mode=any
}

# Nothing else on the server keeps it up to date: Ubuntu's automatic updates
# leave out programs from other sources. Docker is left alone, because its
# update restarts every container there is.
update_caddy() {
  finish_installations
  # Whoever installed it from elsewhere gets the updates from there.
  if [[ -f "$CADDY_SOURCE" ]]; then read_caddy_source || return 1; else apt-get update || true; fi
  apt-get install -y --only-upgrade --no-remove caddy
}

install_software() {
  finish_installations
  # A broken package source of some other program is no reason to stop; if it
  # matters, the installation below fails.
  apt-get update || true
  apt-get install -y ca-certificates curl gnupg || return 1

  if ! command -v docker >/dev/null; then
    curl -fsSL --retry 3 https://get.docker.com -o "$WORK_DIR/get-docker.sh" || return 1
    sh "$WORK_DIR/get-docker.sh" || return 1
  fi
  if ! docker_is_complete; then
    # Named differently by Docker's own packages and by Ubuntu's.
    apt-get install -y docker-compose-plugin docker-buildx-plugin \
      || apt-get install -y docker-compose-v2 docker-buildx || return 1
  fi
  # That service does not exist when Docker was installed as a snap.
  systemctl enable --now docker || docker info >/dev/null || return 1

  if ! command -v caddy >/dev/null; then
    read_caddy_source || return 1
    apt-get install -y caddy || return 1
  fi
}

write_settings() {
  local file="$ENV_FILE.new" url
  (umask 077 && cat "$([[ -f "$ENV_FILE" ]] && echo "$ENV_FILE" || echo .env.example)" >"$file")
  if [[ -z "$(env_value "$file" AUTH_SECRET)" ]]; then
    set +x # a trace of this script must not show the secret
    set_env_value "$file" AUTH_SECRET "$(random_secret)"
  fi
  url="$(env_value "$file" AUTH_URL)"
  url="${url#*://}"
  if [[ "${url%%[:/]*}" != "$DOMAIN" ]]; then
    set_env_value "$file" AUTH_URL "https://$DOMAIN"
    # An override that would keep pointing at the old address (lib/site-url.ts).
    if [[ -n "$(env_value "$file" NEXT_PUBLIC_SITE_URL)" ]]; then
      set_env_value "$file" NEXT_PUBLIC_SITE_URL ""
    fi
  fi
  set_env_value "$file" MC_SERVER_HOST "$MC_HOST"
  set_env_value "$file" MC_SERVER_PORT "$MC_PORT"
  chown "$FILES_OWNER" "$file"
  mv "$file" "$ENV_FILE"
}

# A build downloads hundreds of packages and can fail over a moment's trouble,
# so it gets a second attempt. Not when memory ran out: that would only put the
# Minecraft server through it again.
build_image() {
  docker compose --progress plain build && return 0
  ! ran_out_of_memory || return 1
  printf '\nThat failed. Trying once more.\n\n'
  docker compose --progress plain build
}

ran_out_of_memory() {
  step_output | grep -E 'signal: killed|exit code: 137|heap out of memory|ENOMEM' >/dev/null
}

explain_failed_build() {
  local reason=""
  if ran_out_of_memory; then
    reason=" The server ran out of memory: stop the Minecraft server for a few minutes and try again."
  elif step_output | grep -Fi 'no space left on device' >/dev/null; then
    reason=" The disk of this server is full: remove something large, such as old copies of the Minecraft world, and try again."
  fi
  [[ -f "$WAY_BACK" ]] || die "The site could not be built.$reason Run ./setup.sh again to retry."
  if web_is_healthy; then
    put_back_old_code || true
    mv "$WAY_BACK" "$RUNNING_VERSION"
    die "The new version could not be built.$reason The site keeps running as it was."
  fi
  # An earlier update was cut off and left the site down.
  if quietly "Going back to the version that worked" go_back; then
    die "The new version could not be built.$reason The site runs the old one again. $AFTER_GOING_BACK"
  fi
  die "The new version could not be built.$reason The old one does not start either. Your content is safe in $PWD/data."
}

# ---------------------------------------------------------------------------
# Starting a version, and going back when it does not work
# ---------------------------------------------------------------------------

web_container() { docker compose ps --quiet web 2>/dev/null || true; }

web_is_healthy() {
  local container
  container="$(web_container)"
  [[ -n "$container" ]] \
    && [[ "$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$container")" == healthy ]]
}

running_image() { docker inspect --format '{{.Image}}' "$(web_container)" 2>/dev/null || true; }

runs_previous_version() {
  [[ "$(running_image)" == "$(docker image inspect --format '{{.Id}}' "$IMAGE:previous" 2>/dev/null)" ]]
}

# A version that is not running cannot be returned to when the update fails. It
# may just be stopped, by a restore that was cut off for example, or not be up
# yet after a reboot. So it gets a chance to show that it works.
try_installed_version() {
  local label="Starting the version that is installed" container until=$((SECONDS + 60))
  if ((${#OLD_CONTAINERS[@]} > 0)) || [[ ! -s "$DATABASE" ]] || web_is_healthy; then return 0; fi
  # Two if the old one was just being replaced; the old one is listed last.
  container="$(docker compose ps --all --quiet web 2>/dev/null | tail -n 1)" || return 0
  [[ -n "$container" ]] || return 0
  start_clock "$label"
  docker start "$container" >>"$LOG_FILE" 2>&1 || true
  until web_is_healthy || ((SECONDS >= until)); do sleep 2; done
  stop_clock
  if web_is_healthy; then
    docker compose start backup >>"$LOG_FILE" 2>&1 || true
    result "$label" "$C_GREEN" "done"
  else
    result "$label" "$C_YELLOW" "it does not start, so setup continues without it"
  fi
}

# Only a version that works is worth going back to: the one that runs now or, if
# an earlier update was cut off and left the site down, the one from before it.
remember_running_version() {
  # A container from another folder has other content.
  if ((${#OLD_CONTAINERS[@]} == 0)) && web_is_healthy; then
    if [[ -f "$WAY_BACK" ]] && runs_previous_version; then
      # An earlier update was cut off before it replaced anything, or after it
      # was undone. The time of this file counts too, see go_back.
      touch "$WAY_BACK"
      return 0
    fi
    if docker tag "$(running_image)" "$IMAGE:previous" >>"$LOG_FILE" 2>&1; then
      cat "$RUNNING_VERSION" >"$WAY_BACK" 2>/dev/null || true
      return 0
    fi
    note "Docker lost the version that is running. If the new one does not start, setup cannot undo that."
  fi
  docker image inspect "$IMAGE:previous" >/dev/null 2>&1 || rm -f "$WAY_BACK"
}

start_containers() {
  # When Compose is cut off while it replaces a container, the new one is left
  # behind under a temporary name. After that Compose does not start it, or
  # starts it under that name. Without the leftovers it does the right thing.
  if docker compose ps --all --format '{{.Name}}' | grep -E "^$TEMPORARY_NAME" >/dev/null; then
    docker compose down || return 1
  fi
  # Docker starts a container that stops during its start again and again, and
  # Compose would wait for it forever. The limit is well above the time the health
  # check in docker-compose.yml takes for its verdict. Compose has a limit of its
  # own, --wait-timeout, but older versions do not apply it to depends_on.
  timeout --kill-after=30 --foreground 240 docker compose up --detach --wait --remove-orphans && return 0
  docker compose logs --no-log-prefix --tail 40 web
  return 1
}

start_new_version() {
  if ((${#OLD_CONTAINERS[@]} > 0)); then
    quietly "Stopping the old site" docker rm --force "${OLD_CONTAINERS[@]}" \
      || die "The old site could not be stopped, for the reason above."
  fi
  if [[ ! -s "$DATABASE" ]]; then
    [[ -z "$RESTORE_FROM" ]] || check_chosen_backup
    quietly "Preparing the database" prepare_missing_database \
      || die "The database could not be put in place, for the reason above."
    [[ -z "$RESTORE_FROM" ]] || WARNINGS+=("$NEW_KEY")
  fi
  current_version >"$RUNNING_VERSION"
  if quietly "Starting the site" start_containers; then
    rm -f "$WAY_BACK"
    return 0
  fi
  if [[ ! -f "$WAY_BACK" ]]; then
    docker compose stop >>"$LOG_FILE" 2>&1 || true
    die "The site did not start, for the reason above. Run ./setup.sh again to retry."
  fi
  if quietly "Going back to the version that worked" go_back; then
    die "The new version did not start, so the site runs the old one again. $AFTER_GOING_BACK"
  fi
  die "Neither the new version nor the old one starts. Your content is safe in $PWD/data. Run ./setup.sh again to retry."
}

prepare_missing_database() {
  # A container that is still running holds on to the deleted file, and would go
  # on using it: "up" does not restart a container that has not changed.
  docker compose down || return 1
  if [[ -n "$START_EMPTY" ]]; then
    mkdir -p data/old-backups || return 1
    mv data/backups/*.db data/old-backups/ || return 1
  elif [[ -n "$RESTORE_FROM" ]]; then
    replace_database "$RESTORE_FROM" backup || return 1
  fi
}

put_back_old_code() {
  # So that this folder always holds the version that is running.
  local commit
  commit="$(<"$WAY_BACK")"
  [[ -n "$commit" && "$commit" != "$(current_version)" ]] || return 0
  as_files_owner git reset --keep --quiet "$commit" >>"$LOG_FILE" 2>&1
}

go_back() {
  local snapshot age=""
  docker compose down || return 1
  put_back_old_code || printf 'The files of the old version could not be put back; its image does not need them.\n'
  docker tag "$IMAGE:previous" "$IMAGE" || return 1
  # The new version leaves a copy of the database when it is about to change it
  # (scripts/container-start.sh). The old version needs that one: the first since
  # the update began, because every further attempt may have left another.
  snapshot="$(find data/backups -maxdepth 1 -type f -name 'before-update-*.db' -newer "$WAY_BACK" -printf '%T@ %p\n' \
    | sort -n | sed -n '1s/^[^ ]* //p')"
  if [[ -n "$snapshot" ]]; then
    [[ ! -s "$DATABASE" ]] || keep_current_database || return 1
    # The site has not started yet since an earlier run put a backup in place.
    [[ ! -e "$RESTORED" ]] || age=backup
    if (($(date +%s) - $(backup_time "$snapshot") > 900)); then
      age=backup
      AFTER_GOING_BACK="It has the content of $(backup_date "$snapshot"). Changes made after that are in the newest backup, called 'just before going back'. $NEW_KEY"
    fi
    replace_database "$snapshot" "$age" || return 1
  fi
  start_containers || return 1
  mv "$WAY_BACK" "$RUNNING_VERSION"
}

# ---------------------------------------------------------------------------
# Caddy: HTTPS, and the way from the internet to the container
# ---------------------------------------------------------------------------

# caddyfile_part <site|rest>: this site's part of the file, or everything else.
# Setup only ever replaces the first, so other websites on this server keep
# working. The site's part is what stands between the two marker lines, and any
# block for this domain that an older setup or a person wrote without them.
caddyfile_part() {
  [[ -f "$CADDYFILE" ]] || return 0
  awk -v part="$1" -v domain="$DOMAIN" -v begin="$CADDY_BEGIN" -v end="$CADDY_END" '
    function is_this_site(line,   names, i, n) {
      n = split(line, names, /[ \t,{]+/)
      for (i = 1; i <= n; i++) {
        sub(/^https?:\/\//, "", names[i]); sub(/:[0-9]+$/, "", names[i])
        if (names[i] == domain || names[i] == "www." domain) return 1
      }
      return 0
    }
    $0 == begin { marked = 1; next }
    $0 == end { marked = 0; next }
    {
      if (!marked && depth == 0) site = ($0 !~ /^[ \t]*#/ && is_this_site($0))
      if ((marked || site) == (part == "site")) print
      if (!marked && $0 !~ /^[ \t]*#/) depth += gsub(/{/, "{") - gsub(/}/, "}")
    }' "$CADDYFILE"
}

directives() { sed -e 's/[[:space:]]*#.*$//' -e '/^[[:space:]]*$/d' -e 's/^[[:space:]]*//'; }

# What the settings say apart from the address, which is on the first line.
settings_of_site() { directives | tail -n +2; }

# The rest of the file is worth keeping unless it is empty, the example that
# comes with Caddy, or this site under an earlier address from an older setup.
rest_to_keep() {
  local rest
  rest="$(caddyfile_part rest)"
  [[ -n "$(directives <<<"$rest")" ]] || return 0
  [[ "$(dpkg-query -W -f='${Conffiles}' caddy 2>/dev/null)" != *" $(md5sum <"$CADDYFILE" | cut -d' ' -f1)"* ]] || return 0
  [[ "$(settings_of_site <<<"$rest")" != "$(settings_of_site <Caddyfile)" ]] || return 0
  printf '%s\n\n' "$rest"
}

ask_about_caddyfile() {
  local site
  [[ -f "$CADDYFILE" ]] && ! grep -Fxq -- "$CADDY_BEGIN" "$CADDYFILE" || return 0
  site="$(caddyfile_part site | settings_of_site)"
  [[ -n "$site" && "$site" != "$(settings_of_site <Caddyfile)" ]] || return 0
  heading "$DOMAIN already has its own settings in $CADDYFILE"
  say "  Setup did not write them, or someone changed them since. The standard settings are the"
  say "  safe choice, unless you know this server needs the others. A copy of the file is kept,"
  say "  and settings for other websites stay as they are."
  ask_yes_no "Use the standard settings?" Y || KEEP_CADDYFILE=1
}

configure_caddy() {
  # Next to the real file, because Caddy looks for imported files from there.
  local new="$CADDYFILE.new" old="" template problem
  # The site's part imports this folder; the JASS Panel adds its route there.
  mkdir -p /etc/caddy/conf.d || return 1
  if [[ -z "$KEEP_CADDYFILE" ]]; then
    template="$(sed '/^#/d; /./,$!d' Caddyfile)" || return 1
    {
      rest_to_keep
      printf '%s\n%s\n%s\n' "$CADDY_BEGIN" "${template//$DEFAULT_DOMAIN/$DOMAIN}" "$CADDY_END"
    } >"$new" || return 1
    if ! problem="$(caddy adapt --config "$new" --adapter caddyfile 2>&1 >/dev/null)"; then
      rm -f "$new"
      # A mistake that was there before is shown with its place in the real file.
      if [[ ! -f "$CADDYFILE" ]] || caddy adapt --config "$CADDYFILE" --adapter caddyfile >/dev/null; then
        printf '%s\n' "$problem"
      fi
      return 1
    fi
    if cmp --silent "$new" "$CADDYFILE"; then
      rm -f "$new"
    else
      if [[ -f "$CADDYFILE" ]]; then
        old="$CADDYFILE.before-jass-$(date +%Y%m%d-%H%M%S)"
        cp "$CADDYFILE" "$old" || return 1
      fi
      chmod 644 "$new" && mv "$new" "$CADDYFILE" || return 1
    fi
  fi
  systemctl enable caddy && systemctl reload-or-restart caddy && return 0
  journalctl --unit caddy --lines 20 --no-pager
  if [[ -n "$old" ]]; then
    # By way of a second file, so that a full disk cannot leave half a Caddyfile.
    if install -m 644 "$old" "$new" && mv "$new" "$CADDYFILE"; then
      systemctl reload-or-restart caddy
    else
      CADDY_SETTINGS_NOW="Its settings from before could not be put back; they are in $old."
    fi
  fi
  return 1
}

open_firewall() { ufw allow 80/tcp && ufw allow 443/tcp; }

# ---------------------------------------------------------------------------
# Checks after the start
# ---------------------------------------------------------------------------

in_container() { docker compose exec --no-TTY web node --no-turbofan -r tsx/cjs "$@"; }

# The start-up of the container has already run this, but must not keep the
# whole site offline over one page. Here somebody is reading along.
check_required_pages() {
  local problems
  if ! problems="$(in_container prisma/seed.ts 2>&1 </dev/null)"; then
    printf '%s\n' "$problems" >>"$LOG_FILE"
    WARNINGS+=("One of the site's own pages needs attention: $(grep -m 1 FAILED <<<"$problems" || tail -n 1 <<<"$problems")")
  fi
}

owner_account() { in_container scripts/lib/owner-account.ts "$@"; }
owner_emails() { owner_account show </dev/null 2>>"$LOG_FILE" | only_owners; }

ensure_owner() {
  local owners
  owners="$(owner_emails)" \
    || die "The site is running, but its accounts could not be read. Run ./setup.sh again."
  [[ -z "$owners" ]] || return 0
  [[ -n "$OWNER_EMAIL" ]] || ask_owner "owner@$DOMAIN"
  save_owner create
}

save_owner() {
  # save_owner <create|reset>
  local problem
  problem="$(printf '%s' "$OWNER_PASSWORD" | owner_account "$1" "$OWNER_EMAIL" 2>&1)" \
    || die "The account could not be saved: $problem"
  remember_login "https://$DOMAIN/login"
  result "Saving the account" "$C_GREEN" "done"
}

https_works() {
  # https_works <name>: asks this server directly, so it says something about
  # this server and not about wherever the name currently leads. A page that is
  # not published still counts as an answer.
  local status
  status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 \
    --resolve "$1:443:127.0.0.1" "https://$1/")" && ((status < 500))
}

wait_for_https() {
  # wait_for_https <name> <seconds>
  local until=$((SECONDS + $2))
  until https_works "$1" >>"$LOG_FILE" 2>&1; do
    ((SECONDS < until)) || return 1
    sleep 3
  done
}

check_reachable() {
  local label="Checking https://$DOMAIN"
  start_clock "$label"
  if ! wait_for_https "$DOMAIN" 20; then
    REACH_ADVICE="$(dns_advice)"
    if [[ -z "$REACH_ADVICE" ]]; then
      # Caddy waits longer after every failed attempt; a restart makes it try now.
      systemctl restart caddy || true
      wait_for_https "$DOMAIN" 60 || REACH_ADVICE="$(firewall_advice)"
    fi
  fi
  [[ -n "$REACH_ADVICE" ]] || check_www
  stop_clock
  if [[ -z "$REACH_ADVICE" ]]; then
    result "$label" "$C_GREEN" "it works"
  else
    result "$label" "$C_YELLOW" "not yet, see below"
  fi
}

# People type the address with www. in front as well. Without a record of its own
# they get an error there, while everything else works.
check_www() {
  local own
  ! wait_for_https "www.$DOMAIN" 10 || return 0
  own="$(own_addresses 4)"
  leads_here "www.$DOMAIN" "$own" || (($? == 2)) \
    || WARNINGS+=("the address with www. in front does not work, because it does not lead to this server. Where you manage the domain, set a record of type A with the name www.$DOMAIN and the value $(sed -n 1p <<<"$own").")
}

dns_records() {
  # dns_records <name> <A|AAAA>: what the rest of the world sees. This server's
  # own view is no use here, because its hosts file often contains the domain.
  # Fails when it could not be looked up, which is not the same as no record.
  local answer
  answer="$(curl -fsS --max-time 10 -H 'accept: application/dns-json' \
    "https://cloudflare-dns.com/dns-query?name=$1&type=$2" 2>>"$LOG_FILE")" || return 1
  grep -oE '"type": ?(1|28),[^}]*"data": ?"[^"]+"' <<<"$answer" | sed 's/.*"data": \{0,1\}"//; s/"$//' | sort -u || true
}

own_addresses() {
  # own_addresses <4|6>: the public one first
  curl "-$1" -fsS --max-time 5 https://icanhazip.com 2>/dev/null || true
  ip -o "-$1" address show scope global | awk '{ sub("/.*", "", $4); print $4 }'
}

# leads_here <name> <own addresses>: whether its A records lead to this server and
# nowhere else. Puts the other addresses in ELSEWHERE. Returns 2 when it could not
# be looked up.
leads_here() {
  local records record found=""
  ELSEWHERE=""
  records="$(dns_records "$1" A)" || return 2
  while read -r record; do
    [[ -n "$record" ]] || continue
    if grep -Fx -- "$record" <<<"$2" >/dev/null; then found=1; else ELSEWHERE+=" $record"; fi
  done <<<"$records"
  [[ -n "$found" && -z "$ELSEWHERE" ]]
}

# Says what to change in the domain's DNS settings; nothing when they are fine.
dns_advice() {
  local own address records record elsewhere status=0
  own="$(own_addresses 4)"
  address="$(sed -n 1p <<<"$own")"
  leads_here "$DOMAIN" "$own" || status=$?
  if ((status == 2)); then
    printf '  Setup could not look up where the domain leads. Its DNS settings, which you find where you\n'
    printf '  manage the domain, need two records of type A, for %s and for\n' "$DOMAIN"
    printf '  www.%s, both with the value %s.\n' "$DOMAIN" "$address"
    return 0
  fi
  if ((status != 0)); then
    elsewhere="$ELSEWHERE"
    printf '  Set this where you manage the domain (your DNS settings):\n\n'
    printf '      type A    value %s    name %s\n' "$address" "$DOMAIN"
    leads_here "www.$DOMAIN" "$own" || printf '      type A    value %s    name %s\n' "$address" "www.$DOMAIN"
    if [[ -n "$elsewhere" ]]; then
      printf '\n  At the moment %s leads to%s.\n' "$DOMAIN" "$elsewhere"
    else
      printf '\n  At the moment there is no such record for %s.\n' "$DOMAIN"
    fi
  fi

  own="$(own_addresses 6)"
  records="$(dns_records "$DOMAIN" AAAA)" || return 0
  while read -r record; do
    [[ -n "$record" ]] || continue
    grep -Fx -- "$record" <<<"$own" >/dev/null \
      || printf '  Remove the AAAA record that leads to %s (this server does not have that address).\n' "$record"
  done <<<"$records"
}

firewall_advice() {
  printf '  The domain leads to this server, but the internet cannot reach ports 80 and 443 here.\n'
  printf '  Your hosting provider probably has a firewall of its own (at OVH: "Network Firewall" in\n'
  printf '  the control panel). Let TCP ports 80 and 443 through there.\n'
}

daily_backup_works() {
  [[ -n "$(docker compose ps --status running --quiet backup 2>/dev/null)" ]] \
    && [[ -n "$(find data/backups -maxdepth 1 -type f -name 'dev-*.db' -mmin -1500 -print -quit)" ]]
}

wait_for_backup() {
  # wait_for_backup <seconds>
  local until=$((SECONDS + $1))
  until daily_backup_works; do
    ((SECONDS < until)) || return 1
    sleep 2
  done
}

check_backups() {
  local label="Checking the daily backup"
  start_clock "$label"
  if ! wait_for_backup 60; then
    # It tries once an hour; after a restart it tries at once.
    docker compose restart backup >>"$LOG_FILE" 2>&1 || true
    wait_for_backup 30 || BACKUP_PROBLEM=1
  fi
  stop_clock
  if [[ -z "$BACKUP_PROBLEM" ]]; then
    result "$label" "$C_GREEN" "it works"
    return 0
  fi
  result "$label" "$C_RED" "failed"
  docker compose logs --no-log-prefix --tail 20 backup >>"$LOG_FILE" 2>&1 || true
  WARNINGS+=("There is no daily backup at the moment. The reason is at the end of $PWD/$LOG_FILE.")
}

clean_up() {
  # The timer of an older setup, which never produced a usable backup.
  if [[ -e /etc/systemd/system/jass-db-backup.timer ]]; then
    systemctl disable --now jass-db-backup.timer || true
    rm -f /etc/systemd/system/jass-db-backup.timer /etc/systemd/system/jass-db-backup.service
    systemctl daemon-reload || true
  fi
  # Old versions of the site and of its build steps, several GB each time.
  docker image rm "$IMAGE:previous" || true
  docker image prune --force --filter label=com.docker.compose.project=jass || true
  docker builder prune --force --filter until=24h
}

show_summary() {
  local warning
  if [[ -z "$REACH_ADVICE" ]]; then
    heading "Your site is ready: https://$DOMAIN"
  else
    heading "Your site is installed, but https://$DOMAIN does not lead to it yet"
    printf '%s\n' "$REACH_ADVICE"
    say "  After that the site works by itself, usually within the hour. To check, run ./setup.sh again."
  fi
  for warning in "${WARNINGS[@]}"; do note "$warning"; done
  show_login
  heading "From here on"
  say "  Accounts for others:  log in, then Admin > Users"
  [[ -n "$BACKUP_PROBLEM" ]] || say "  Backups:              every day, in $PWD/data/backups"
  say "  Anything else:        run ./setup.sh again to update the site, set a new password,"
  say "                        go back to a backup or change the address"
}

# ---------------------------------------------------------------------------
# Backups
# ---------------------------------------------------------------------------

backup_time() {
  # backup_time <file>: in seconds. Taken from its name, which is in UTC: the
  # time of the file itself is lost when it is downloaded and put back.
  local name="${1##*/}"
  if [[ "$name" =~ -([0-9]{8})-([0-9]{2})([0-9]{2})([0-9]{2})\.db$ ]]; then
    date -u -d "${BASH_REMATCH[1]} ${BASH_REMATCH[2]}:${BASH_REMATCH[3]}:${BASH_REMATCH[4]}" +%s 2>/dev/null && return 0
  fi
  date -r "$1" +%s
}

backup_date() { LC_ALL=C date -d "@$(backup_time "$1")" '+%-d %B %Y, %H:%M %Z'; }

backup_files() {
  # backup_files <name pattern>: newest first
  local file
  [[ -d data/backups ]] || return 0
  find data/backups -maxdepth 1 -type f -name "$1" 2>/dev/null \
    | while IFS= read -r file; do printf '%s %s\n' "$(backup_time "$file")" "$file"; done \
    | sort -rn | cut -d' ' -f2-
}

newest_backup() { backup_files "$1" | sed -n 1p; }

# replace_database <file> [backup]: only while the containers are stopped. With
# "backup", the site starts without the keys of the wiki assistant, because one
# that was removed after the backup was made would otherwise work again.
#
# The containers can write in these folders and setup runs as root, so it never
# follows a link there: one that leads out of the folder would let a hacked
# container read or overwrite any file of this server.
replace_database() {
  rm -f "$DATABASE.incoming" || return 1
  if ! cp --no-dereference "$1" "$DATABASE.incoming" || ! sync "$DATABASE.incoming"; then
    rm -f "$DATABASE.incoming"
    return 1
  fi
  # Set before the database is replaced and removed after it: cut off in between,
  # the site starts without the keys, and not with one too many.
  if [[ "${2:-}" == backup ]]; then
    rm -f "$RESTORED" || return 1
    : >"$RESTORED" || return 1
  fi
  # The old file goes before its journal, because without the journal it may be
  # damaged. Cut off after this, setup continues in finish_replacing_database.
  rm -f "$DATABASE" || return 1
  # Left behind, it would be replayed into the new file.
  rm -f "$DATABASE"-journal "$DATABASE"-wal "$DATABASE"-shm || return 1
  mv -T "$DATABASE.incoming" "$DATABASE" || return 1
  [[ "${2:-}" == backup ]] || rm -f "$RESTORED"
}

# The old database is only removed once the new one is complete. So if just the
# new one is there, an earlier run was cut off between the two.
finish_replacing_database() {
  if [[ -e "$DATABASE" ]]; then
    rm -f "$DATABASE.incoming"
  elif [[ -f "$DATABASE.incoming" && ! -L "$DATABASE.incoming" ]]; then
    rm -f "$DATABASE"-journal "$DATABASE"-wal "$DATABASE"-shm
    mv -T "$DATABASE.incoming" "$DATABASE"
  fi
}

choose_backup() {
  # Puts the chosen file in RESTORE_FROM.
  local files i kind
  mapfile -t files < <(backup_files '*.db')
  ((${#files[@]} > 0)) || die "There are no backups yet. The first one is made on the day of the installation."
  heading "Go back to which backup?"
  for i in "${!files[@]}"; do
    case "${files[i]##*/}" in
      before-update-*) kind="just before an update" ;;
      before-restore-*) kind="just before going back" ;;
      *) kind="daily backup" ;;
    esac
    printf '  %2d) %s   %s\n' $((i + 1)) "$(backup_date "${files[i]}")" "$kind"
  done
  ask "Choice" 1 check_choice "${#files[@]}"
  RESTORE_FROM="${files[REPLY - 1]}"
}

# The site may well start with a damaged backup. Then some page does not work, and
# no backup can be made anymore.
check_chosen_backup() {
  local status=0
  docker compose run --rm --no-deps --no-TTY --env "DATABASE_URL=file:/app/backups/${RESTORE_FROM##*/}" \
    --entrypoint node backup --no-turbofan -r tsx/cjs scripts/backup-db.ts --check \
    >>"$LOG_FILE" 2>&1 </dev/null || status=$?
  # Any other failure says nothing about the backup.
  ((status == 3)) || return 0
  note "This backup is damaged. With it, parts of the site may be missing or not work."
  ask_yes_no "Use it all the same?" N || die "The backup was not used. Run ./setup.sh again to choose another one."
}

confirm_backup() {
  say "  Everything changed on the site since then is undone, accounts included. The current state"
  say "  is added to this list, so you can come back to it. Uploaded files are not affected."
  ask_yes_no "Go back to $(backup_date "$RESTORE_FROM")?" N || die "Nothing was changed."
}

CURRENT_COPY="" # the file that keep_current_database made

keep_current_database() {
  local output name
  docker compose stop || return 1
  output="$(docker compose run --rm --no-deps --no-TTY --entrypoint node backup \
    --no-turbofan -r tsx/cjs scripts/backup-db.ts --before-restore 2>&1)" || true
  printf '%s\n' "$output"
  name="$(sed -n 's/^Backup written to .*\/\(before-restore-[^/]*\.db\)$/\1/p' <<<"$output")"
  CURRENT_COPY="data/backups/$name"
  [[ -z "$name" || ! -s "$CURRENT_COPY" ]] || return 0
  # A damaged database cannot be copied properly, and may be the very reason to
  # do this. Then a plain copy of the file will do.
  CURRENT_COPY="data/backups/before-restore-$(date -u +%Y%m%d-%H%M%S).db"
  rm -f "$CURRENT_COPY.partial"
  cp --no-dereference "$DATABASE" "$CURRENT_COPY.partial" && mv -T "$CURRENT_COPY.partial" "$CURRENT_COPY" && return 0
  rm -f "$CURRENT_COPY.partial"
  return 1
}

restore_chosen_backup() {
  local chosen="$WORK_DIR/chosen.db" date current=""
  date="$(backup_date "$RESTORE_FROM")"
  # The site has not started yet since an earlier run put a backup in place.
  [[ ! -e "$RESTORED" ]] || current=backup
  # Making the copy below may push the chosen one out of the list.
  cp --no-dereference "$RESTORE_FROM" "$chosen" || die "The backup could not be read, so nothing was changed."
  heading "Going back to $date"
  quietly "Keeping a copy of the site as it is now" keep_current_database \
    || start_as_it_was "The current state could not be copied, so the backup was not used."
  quietly "Putting the backup in place" replace_database "$chosen" backup \
    || start_as_it_was "The backup could not be put in place."
  if ! quietly "Starting the site" start_containers; then
    docker compose stop >>"$LOG_FILE" 2>&1 || true
    quietly "Taking the backup out again" replace_database "$CURRENT_COPY" "$current" \
      || die "The site does not start with that backup, and what was there before could not be put back. The site is offline. Its content is safe in $PWD/$CURRENT_COPY. Run ./setup.sh again and choose 3 to go back to it."
    start_as_it_was "The site does not start with that backup, so it was taken out again."
  fi
  ensure_owner
  heading "The site is back to how it was on $date"
  say "  $NEW_KEY"
}

# start_as_it_was <what went wrong>: the end of a restore that did not work.
start_as_it_was() {
  if quietly "Starting the site as it was" start_containers; then
    die "$1 The site runs as it did before."
  fi
  die "$1 The site does not start anymore, so it is offline. Its content is safe in $PWD/data. Run ./setup.sh again and choose 1 (update) or 3 (another backup)."
}

# ---------------------------------------------------------------------------
# Changing the owner's password or the address
# ---------------------------------------------------------------------------

make_sure_it_runs() {
  quietly "Checking that the site is running" start_containers \
    || die "The site does not start, for the reason above. Run ./setup.sh again and choose 1 (update) or 3 (go back to a backup)."
}

change_owner_password() {
  local list owners
  make_sure_it_runs
  list="$(owner_emails)" || die "The accounts could not be read, so nothing was changed. Run ./setup.sh again."
  if [[ -z "$list" ]]; then
    ensure_owner
    return 0
  fi
  mapfile -t owners <<<"$list"
  heading "A new password for an owner or developer"
  OWNER_EMAIL="${owners[0]}"
  if ((${#owners[@]} > 1)); then
    say "  Accounts: ${owners[*]}"
    ask "Whose password" "$OWNER_EMAIL" check_email
    OWNER_EMAIL="$REPLY"
  else
    say "  Email: $OWNER_EMAIL"
  fi
  ask_password
  save_owner reset
}

change_address() {
  # change_address <new domain, or empty to ask>
  local minecraft_before="$MC_HOST:$MC_PORT"
  if [[ -n "$1" ]]; then
    DOMAIN="$1"
  else
    heading "Addresses (press Enter to leave one as it is)"
    ask_addresses "$DOMAIN"
  fi
  ask_about_caddyfile
  heading "Changing the address to https://$DOMAIN"
  # First, because it is the step that can be refused, and nothing else has
  # changed yet: a site and a Caddy that disagree about the address cannot log
  # anybody in.
  quietly "Setting up HTTPS (Caddy)" configure_caddy || die "$CADDY_FAILED $CADDY_SETTINGS_NOW The address was not changed."
  write_settings
  make_sure_it_runs
  check_reachable
  [[ "$MC_HOST:$MC_PORT" == "$minecraft_before" ]] \
    || WARNINGS+=("The status on the site is now that of $MC_HOST. The address that players copy there is a text, which setup does not change: log in, switch on \"Edit\", and change it on the front page.")
  show_summary
}
