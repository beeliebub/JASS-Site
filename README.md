# JASS — Just A Simple Server

The website for **JASS** ("Just A Simple Server"), a Minecraft survival server at
`justasimpleserver.net`. Public pages (Home, Rules, Wiki at `/wiki`, News, plus any custom
nested pages an admin creates) are built from an admin-editable, block-based page
builder — content lives in the database, and logged-in admins edit it in place, in
real time. Pages can be redirects, and the builder includes wiki indexes, infoboxes,
sanitized wiki articles, and cross-links between published pages.

## Tech stack

Next.js (App Router, TypeScript) + Tailwind CSS + Prisma 7 (SQLite) + Auth.js v5. See
`CLAUDE.md` for version details and this dev environment's known quirks.

## Put the site online

You need a server with Ubuntu or Debian and a domain name. Log in to the server and paste:

```bash
sudo apt update; sudo apt install -y git && git clone https://github.com/beeliebub/JASS-Site.git && cd JASS-Site && ./setup.sh
```

Setup asks for the website address, the address of the Minecraft server, and the email
and password for your owner account. Enter accepts each suggestion. The rest takes 5 to
10 minutes and needs no attention. When it is done, the site is online with HTTPS, your
login works, and a backup is made every day.

If setup is interrupted, for example because the connection to the server was lost, log in
again, run `cd JASS-Site && ./setup.sh`, and press Enter at whatever it asks. It carries on
from where it was.

The one thing setup cannot do is lead your domain to the server. Where you manage the
domain, open its DNS settings and create two records of type `A`, one for the domain
itself (often written as `@`) and one for `www`, both with the server's IP address. The
order does not matter: if the records are not there yet, setup tells you at the end what
to enter, and the site starts working by itself once they are.

### From then on

The site is run in the browser. Log in at `/login`, and an "Edit" switch appears in the
header; with it on, you change the texts right on the page. Everything else is under
`/admin`: new pages, the menu, news, pictures, themes, settings, accounts, and a list of
all changes, where almost everything can be undone.

For everything that concerns the server there is one command, in the folder of the site:

```bash
./setup.sh
```

It offers to:

1. update the site to the latest version (this keeps all content, and puts the old
   version back if the new one does not work)
2. set a new password for an owner or developer, for when it was forgotten
3. go back to a backup
4. change the website address or the Minecraft address

## Accounts

There are three roles. All of them edit all content, pages and navigation.

- `ADMIN` does only that.
- `OWNER` also manages accounts and the keys of the wiki assistant, downloads backups, and
  can lock the site against all changes.
- `DEVELOPER` has exactly the rights of an owner, for somebody who looks after the technical
  side.

Setup creates the first `OWNER`; every other account is made at `/admin/users`, where owners
and developers also change roles. The last `OWNER` cannot be deleted or get another role, not
even by a developer, so the site always keeps an owner. It has no public sign-up.

## Let an assistant keep the wiki up to date

An AI assistant, such as Claude, can read the wiki and change its articles. For this the
site has a small entrance of its own, `/api/wiki`, with its own key. The key opens nothing
else: no accounts, no settings, no other pages.

1. Log in as an owner or developer, open "Wiki assistant" under `/admin`, and make a key.
2. Save the key file. The key is shown only this once. Keep the file outside of folders you
   share or publish.
3. Copy the note from the same page into the assistant's instructions, and tell it where the
   key file is. The note says how to fetch the guide, and the guide explains the rest: what
   is on the wiki, how to change it, and how articles here are written.

What you can rely on:

- Every change of the assistant is listed under "Changes" with the name of its key. You can
  undo one of them, or several at once.
- If somebody has edited a page since the assistant read it, its change is refused.
- A page it makes stays hidden until you publish it. It can hide a page again, but it can't
  publish or delete one.
- While the owner has locked all changes in the settings, the assistant is locked out too.
- Changes to pages that are already published are visible at once. The assistant can try a
  change out first without saving it.
- Under "House rules" on the same page you can write down how you want the wiki to be
  written. The assistant reads it with the guide.
- When you remove the key, it stops working at once. A backup that is put back never brings
  an old key back.

## Resource packs

On the `/resource` page players download the newest resource pack, and admins upload new
ones. There admins also find the lines to copy into the `server.properties` file of the
Minecraft server, which then offers the pack to everybody who joins. Copy them again after
every upload: until then the server keeps offering the old pack. A pack stays until an admin
deletes it.

## Work on the site on your own computer

You need Node.js, in the version marked LTS on https://nodejs.org. The database is a single
file, so there is nothing else to install.

```bash
git clone https://github.com/beeliebub/JASS-Site.git && cd JASS-Site && ./setup.sh
```

Choose "This is my own computer". Setup installs the packages, creates `.env` and a
database with example content, makes a login for you, and starts the site at
`http://localhost:3000`. Running it again is safe: it brings packages and database up to
date and leaves your settings and content alone.

```bash
npm run dev         # start the site, http://localhost:3000
npm run build       # production build
npm run lint        # eslint
npm test            # the few automated tests, see CLAUDE.md
npm run db:seed     # fills an empty database, and adds built-in pages that are missing
npm run db:backup   # copy of the database in backups/
```

The starting content is only written into an empty database. To see the newest version of it
on your computer, delete `prisma/dev.db` and run `./setup.sh` again; everything in that
database is gone then.

## Further reading

- `docs/DEPLOYMENT.md`: how the server is put together and why, all settings, backups,
  the JASS Panel, and the checklist for a release
- `CLAUDE.md`: details of the stack and known problems of the development machine
