import "dotenv/config";
import { closeSync, fsyncSync, mkdirSync, openSync, readdirSync, renameSync, rmSync, unlinkSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";

/**
 * Produces a timestamped, consistent snapshot of the SQLite database into
 * `backups/`. Uses SQLite's `VACUUM INTO`, which — unlike a raw file copy of
 * prisma/dev.db — always writes a complete, uncorrupted snapshot even if a
 * request is mid-write when this runs. Run via `npm run db:backup`.
 *
 * `--before-update` and `--before-restore` keep a separately named copy from
 * just before the database is changed (scripts/container-start.sh) or replaced
 * (setup.sh). `--check` writes nothing: it is how setup.sh looks at a copy before
 * going back to it.
 *
 * On a server the `backup` container runs this once a day, and ./setup.sh can
 * go back to any of the copies. See docs/DEPLOYMENT.md.
 */

const BACKUP_DIR = path.join(process.cwd(), "backups");

/** File name prefix -> how many to keep. */
const RETENTION = { "dev-": 7, "before-update-": 5, "before-restore-": 5 };

/** `20261223-023601`, in UTC, so that names sort by age and mean the same on every machine. */
function timestamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
}

/**
 * Goes by the time in the name. The time of the file itself is lost when a
 * backup is downloaded and put back, and the newest could then be taken for the
 * oldest. The one just written always stays, whatever the clock says.
 */
function pruneOldBackups(justWritten: string) {
  for (const [prefix, keep] of Object.entries(RETENTION)) {
    const names = readdirSync(BACKUP_DIR)
      .filter((name) => name.startsWith(prefix) && name.endsWith(".db"))
      .sort()
      .reverse();

    for (const name of names.slice(keep)) {
      if (name === justWritten) continue;
      unlinkSync(path.join(BACKUP_DIR, name));
      console.log(`Pruned old backup: ${name}`);
    }
  }
}

/**
 * Opening a SQLite path that does not exist creates an empty database there,
 * so a wrong DATABASE_URL would otherwise produce an empty "backup" and report
 * success. Every real database has Prisma's migration table.
 */
async function assertIsSiteDatabase() {
  const tables = await prisma.$queryRawUnsafe<unknown[]>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '_prisma_migrations'",
  );
  if (tables.length === 0) {
    throw new Error(
      `${process.env.DATABASE_URL ?? "The default database"} is empty, so there is nothing to back up. Check DATABASE_URL.`,
    );
  }
}

/**
 * The site may well start with a damaged copy. Then some page does not work, and
 * no backup can be made anymore. The exit status of its own tells setup.sh that
 * the copy has the problem, and not Docker.
 */
async function checkCopy() {
  let found: string;
  try {
    await assertIsSiteDatabase();
    const [row] = await prisma.$queryRawUnsafe<{ quick_check: string }[]>("PRAGMA quick_check");
    found = row.quick_check;
  } catch (error) {
    found = String(error);
  }
  if (found === "ok") return;
  console.error(`Damaged: ${found}`);
  process.exitCode = 3;
}

async function writeSnapshot(destination: string) {
  // Written under a temporary name first: a snapshot cut short by a full disk
  // or a restart must not look like a finished one.
  const partial = `${destination}.partial`;
  try {
    // VACUUM INTO takes a plain SQL string literal — escape any embedded
    // single quotes just in case the resolved path ever contains one.
    await prisma.$executeRawUnsafe(`VACUUM INTO '${partial.replace(/'/g, "''")}'`);
    // SQLite does not flush this file to disk itself.
    const file = openSync(partial, "r+");
    fsyncSync(file);
    closeSync(file);
    renameSync(partial, destination);
  } finally {
    rmSync(partial, { force: true });
  }
}

async function main() {
  const [occasion, ...rest] = process.argv.slice(2);
  if (occasion === "--check" && rest.length === 0) return checkCopy();
  if (rest.length > 0 || (occasion && occasion !== "--before-update" && occasion !== "--before-restore")) {
    throw new Error("Usage: npm run db:backup [-- --before-update | --before-restore | --check]");
  }

  await assertIsSiteDatabase();
  mkdirSync(BACKUP_DIR, { recursive: true });
  const prefix = occasion ? `${occasion.slice(2)}-` : "dev-";
  const name = `${prefix}${timestamp()}.db`;
  await writeSnapshot(path.join(BACKUP_DIR, name));
  // setup.sh reads the name from this line.
  console.log(`Backup written to ${path.join(BACKUP_DIR, name)}`);

  pruneOldBackups(name);
}

main()
  .catch((error) => {
    console.error("Backup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
