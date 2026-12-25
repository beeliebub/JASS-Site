import { execFile, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { describe, expect, it as base } from "vitest";
import { PrismaClient } from "@/app/generated/prisma/client";

/**
 * scripts/container-start.sh runs unattended against the live database on every
 * start, so a mistake in it costs real content, and so does one in the copies
 * that scripts/backup-db.ts makes. These tests run the real scripts in a copy of
 * the parts of the project they use.
 */

const REPO = process.cwd();
const hasTools = ["bash", "flock"].every((tool) => spawnSync(tool, ["--version"]).status === 0);

/** A copy of the parts of the project the scripts use, with an empty data folder. */
class Site {
  readonly folder = fs.mkdtempSync(path.join(os.tmpdir(), "jass-start-"));
  private readonly clients: PrismaClient[] = [];

  constructor() {
    for (const name of ["node_modules", "app", "lib"]) fs.symlinkSync(path.join(REPO, name), this.path(name));
    for (const name of ["package.json", "tsconfig.json", "prisma.config.ts", "scripts"]) {
      fs.cpSync(path.join(REPO, name), this.path(name), { recursive: true });
    }
    fs.mkdirSync(this.path("prisma"));
    for (const name of ["schema.prisma", "seed.ts", "migrations"]) {
      fs.cpSync(path.join(REPO, "prisma", name), this.path("prisma", name), { recursive: true });
    }
    fs.mkdirSync(this.path("data"));
    fs.mkdirSync(this.path("backups"));
  }

  path(...names: string[]) {
    return path.join(this.folder, ...names);
  }

  files(folder: string) {
    return fs.readdirSync(this.path(folder)).sort();
  }

  openDatabase(file = "data/dev.db") {
    const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${this.path(file)}` }) });
    this.clients.push(client);
    return client;
  }

  /** Starts the container's entrypoint with a stand-in for the web server. */
  start() {
    return this.run("bash", ["scripts/container-start.sh", "echo", "WEB SERVER STARTED"]);
  }

  /** Kills the entrypoint and everything it runs once `when` is true of what it has written. */
  startAndKill(when: (output: string) => boolean) {
    const child = spawn("bash", ["scripts/container-start.sh", "echo", "WEB SERVER STARTED"], { cwd: this.folder, env: this.env(), detached: true });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (when(output)) process.kill(-child.pid!, "SIGKILL");
    });
    return new Promise((resolve) => child.on("close", resolve));
  }

  /** What the backup container runs once a day. */
  backup() {
    return this.run("node", ["--no-turbofan", "-r", "tsx/cjs", "scripts/backup-db.ts"]);
  }

  /** How ./setup.sh looks at a copy before going back to it. */
  check(file: string) {
    return this.run("node", ["--no-turbofan", "-r", "tsx/cjs", "scripts/backup-db.ts", "--check"], file);
  }

  private env(database = "data/dev.db") {
    return { ...process.env, DATABASE_URL: `file:${this.path(database)}` };
  }

  private run(command: string, args: string[], database?: string) {
    return new Promise<{ status: number; output: string }>((resolve) => {
      execFile(command, args, { cwd: this.folder, env: this.env(database) }, (error, stdout, stderr) => {
        resolve({ status: error ? Number(error.code) : 0, output: stdout + stderr });
      });
    });
  }

  async remove() {
    await Promise.all(this.clients.map((client) => client.$disconnect()));
    fs.rmSync(this.folder, { recursive: true, force: true });
  }
}

const it = base.extend<{ site: Site }>({
  // The empty braces tell vitest that this fixture needs no other.
  site: async ({}, provide) => {
    const site = new Site();
    await provide(site);
    await site.remove();
  },
});

// Every test has a folder of its own and mostly waits for other programs.
describe.skipIf(!hasTools)("container start", { concurrent: true, timeout: 60_000 }, () => {
  it("creates a filled database once, then leaves its content alone", async ({ site }) => {
    // What an interrupted first start leaves behind.
    fs.writeFileSync(site.path("data/dev.db.new"), "half a database");
    fs.writeFileSync(site.path("data/dev.db.new-journal"), "its journal");

    const first = await site.start();
    expect(first.output).toContain("WEB SERVER STARTED");
    expect(site.files("data").filter((name) => name.includes(".new"))).toEqual([]);

    const db = site.openDatabase();
    const post = await db.post.findFirstOrThrow();
    const deleted = await db.feature.findFirstOrThrow();
    await db.post.update({ where: { id: post.id }, data: { title: "Written by an admin" } });
    await db.feature.delete({ where: { id: deleted.id } });
    await db.page.delete({ where: { slug: "panel" } });
    const features = await db.feature.count();

    const second = await site.start();
    expect(second.output).toContain("WEB SERVER STARTED");
    expect((await db.post.findUniqueOrThrow({ where: { id: post.id } })).title).toBe("Written by an admin");
    expect(await db.feature.count()).toBe(features);
    // The pages the site cannot do without do come back.
    expect(await db.page.findUnique({ where: { slug: "panel" } })).toMatchObject({ protected: true });
    // Nothing to migrate, so no copy either.
    expect(site.files("backups")).toEqual([]);
  });

  it("refuses to put an empty site in the place of a missing database", async ({ site }) => {
    fs.writeFileSync(site.path("backups/dev-20260101-000000.db"), "a backup");
    const result = await site.start();
    expect(result.status).toBe(1);
    expect(result.output).not.toContain("WEB SERVER STARTED");
    expect(site.files("data").filter((name) => name.startsWith("dev.db") && !name.endsWith(".lock"))).toEqual([]);
  });

  it("leaves the database as it was when a migration fails, and keeps one backup of it, however often it is retried", async ({ site }) => {
    expect((await site.start()).status).toBe(0);
    const pages = await site.openDatabase().page.count();

    const migration = site.path("prisma/migrations/99999999999999_next");
    fs.mkdirSync(migration);
    fs.writeFileSync(path.join(migration, "migration.sql"), 'DELETE FROM "Page";\nTHIS IS NOT SQL;\n');

    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await site.start();
      expect(result.status).toBe(1);
      expect(result.output).not.toContain("WEB SERVER STARTED");
      expect(await site.openDatabase().page.count()).toBe(pages);
    }
    const copies = site.files("backups");
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatch(/^before-update-/);
    expect(await site.openDatabase(`backups/${copies[0]}`).page.count()).toBe(pages);

    // Somebody used the old version since. What they did belongs in a backup too.
    await site.openDatabase().tag.create({ data: { name: "Made since", color: "#336699" } });
    fs.renameSync(site.path("backups", copies[0]), site.path("backups/before-update-20260101-000000.db"));
    fs.writeFileSync(path.join(migration, "migration.sql"), 'CREATE TABLE "Next" ("id" TEXT NOT NULL PRIMARY KEY);\n');
    expect((await site.start()).output).toContain("WEB SERVER STARTED");
    expect(site.files("backups")).toHaveLength(2);
    expect(await site.openDatabase(`backups/${site.files("backups")[1]}`).tag.count({ where: { name: "Made since" } })).toBe(1);
    expect(site.files("data").filter((name) => name.includes(".new"))).toEqual([]);
  });

  it("begins an update again that was cut off", async ({ site }) => {
    expect((await site.start()).status).toBe(0);
    const migration = site.path("prisma/migrations/99999999999999_next");
    fs.mkdirSync(migration);
    // Long enough to be cut off in the middle, as by a power cut.
    fs.writeFileSync(
      path.join(migration, "migration.sql"),
      `CREATE TABLE "Next" ("id" INTEGER PRIMARY KEY);
WITH RECURSIVE "n"("i") AS (SELECT 1 UNION ALL SELECT "i" + 1 FROM "n" WHERE "i" < 60000000) INSERT INTO "Next" SELECT max("i") FROM "n";\n`,
    );
    await site.startAndKill((output) => output.includes("Applying migration"));
    fs.writeFileSync(path.join(migration, "migration.sql"), 'CREATE TABLE "Next" ("id" INTEGER PRIMARY KEY);\n');

    expect((await site.start()).output).toContain("WEB SERVER STARTED");
    expect(await site.openDatabase().$queryRawUnsafe('SELECT count(*) AS "rows" FROM "Next"')).toEqual([{ rows: BigInt(0) }]);
    expect(site.files("backups")).toHaveLength(1);
  });

  it("brings no key of the wiki assistant back with a backup", async ({ site }) => {
    expect((await site.start()).status).toBe(0);
    const db = site.openDatabase();
    const makeKey = () => db.wikiKey.create({ data: { name: "helper", keyHash: "a hash" } });
    await makeKey();
    expect((await site.start()).status).toBe(0);
    expect(await db.wikiKey.count()).toBe(1);

    // What ./setup.sh leaves behind when it puts a backup in place.
    fs.writeFileSync(site.path("data/dev.db.restored"), "");
    expect((await site.start()).output).toContain("WEB SERVER STARTED");
    expect(await db.wikiKey.count()).toBe(0);

    // Only once: a key made after that stays.
    await makeKey();
    expect((await site.start()).status).toBe(0);
    expect(await db.wikiKey.count()).toBe(1);
  });

  it("keeps the newest copies by the time in their names, and always the one it just made", async ({ site }) => {
    expect((await site.start()).status).toBe(0);
    const put = (name: string) => fs.writeFileSync(site.path("backups", name), "put back today");
    const days = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((day) => `dev-2026010${day}-030000.db`);
    // The newest first, so that the times of the files say the opposite.
    for (const name of days.toReversed()) put(name);

    expect((await site.backup()).status).toBe(0);
    expect(site.files("backups")).toHaveLength(7);
    expect(site.files("backups").slice(0, 6)).toEqual(days.slice(3));

    // As if the clock of the server had been far ahead.
    for (const day of [1, 2, 3, 4, 5, 6, 7]) put(`dev-2099010${day}-030000.db`);
    const written = /Backup written to .*\/(dev-\d{8}-\d{6}\.db)/.exec((await site.backup()).output)?.[1];
    expect(site.files("backups")).toContain(written);
  });

  it("tells a damaged copy from a good one", async ({ site }) => {
    expect((await site.start()).status).toBe(0);
    expect((await site.backup()).status).toBe(0);
    const copy = `backups/${site.files("backups")[0]}`;
    expect((await site.check(copy)).status).toBe(0);

    // One bad spot, as a failing disk leaves it, is enough.
    const bytes = fs.readFileSync(site.path(copy));
    const page = 4096;
    bytes.fill(0xff, 40 * page, 41 * page);
    fs.writeFileSync(site.path(copy), bytes);
    expect(await site.check(copy)).toMatchObject({ status: 3, output: expect.stringContaining("Damaged") });

    fs.writeFileSync(site.path(copy), "not a database");
    expect((await site.check(copy)).status).toBe(3);
  });

  it("does not call an empty file a backup", async ({ site }) => {
    const result = await site.backup();
    expect(result.status).toBe(1);
    expect(site.files("backups")).toEqual([]);
  });
});
