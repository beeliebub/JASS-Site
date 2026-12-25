import "server-only";
import { constants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

/** "dev-20261224-031200.db", see scripts/backup-db.ts. The time is in UTC. */
const BACKUP_NAME = /^(dev|before-update|before-restore)-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)\.db$/;
const DAILY = "dev";
const FOLDER = "backups";
const HOUR = 60 * 60 * 1000;

export type Backup = { name: string; kind: string; time: Date; size: number };

export type BackupState = {
  /** Newest first. */
  copies: Backup[];
  /** How many there are of each kind. */
  daily: number;
  beforeUpdate: number;
  beforeRestore: number;
  /** `starting`: none from the last two days, but the site has only just been started. `overdue`: the daily backup has stopped. */
  state: "fine" | "starting" | "overdue";
};

/**
 * Copies are only made by themselves where docker-compose.yml runs the site,
 * with the database in `data`. A developer's computer may hold a few made by
 * hand, and how old those are says nothing.
 */
function madeByItself(): boolean {
  const database = path.resolve((process.env.DATABASE_URL ?? "").replace(/^file:/, ""));
  return path.dirname(database) === path.resolve("data");
}

const isGone = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT";

async function findCopies(): Promise<Backup[]> {
  const names = await fs.readdir(FOLDER).catch((error) => (isGone(error) ? [] : Promise.reject(error)));
  const copies = names.map(async (name): Promise<Backup[]> => {
    const [, kind, ...time] = BACKUP_NAME.exec(name) ?? [];
    if (!kind) return [];
    const [year, month, day, hour, minute, second] = time.map(Number);
    // An old one can be cleared away while this runs.
    const file = await fs.stat(path.join(FOLDER, name)).catch((error) => (isGone(error) ? null : Promise.reject(error)));
    return file ? [{ name, kind, time: new Date(Date.UTC(year, month - 1, day, hour, minute, second)), size: file.size }] : [];
  });
  return (await Promise.all(copies)).flat().sort((a, b) => b.time.getTime() - a.time.getTime());
}

/** One of the copies, open for reading, or null if there is none of that name. The name comes from outside, so only the form that copies have gets through. */
export async function openBackup(name: string): Promise<fs.FileHandle | null> {
  if (!BACKUP_NAME.test(name)) return null;
  return fs.open(path.join(FOLDER, name), constants.O_RDONLY | constants.O_NOFOLLOW).catch((error) => (isGone(error) ? null : Promise.reject(error)));
}

/** The copies of the database in the folder that the site shares with the backup container. Null where nothing makes any. */
export async function getBackupState(now = Date.now(), runningFor = process.uptime() * 1000): Promise<BackupState | null> {
  if (!madeByItself()) return null;
  let copies: Backup[];
  try {
    copies = await findCopies();
  } catch (error) {
    console.error("The folder with the backups could not be read:", error);
    return null;
  }
  const count = (kind: string) => copies.filter((copy) => copy.kind === kind).length;

  // A copy from before an update proves nothing about the daily ones.
  const lastDaily = copies.find(({ kind }) => kind === DAILY);
  // The same two days after which ./setup.sh says so (scripts/lib/server.sh).
  const isFresh = lastDaily !== undefined && now - lastDaily.time.getTime() <= 48 * HOUR;
  return {
    copies,
    daily: count(DAILY),
    beforeUpdate: count("before-update"),
    beforeRestore: count("before-restore"),
    // A server that was off makes up for the copy it missed once the site runs again.
    state: isFresh ? "fine" : runningFor < 2 * HOUR ? "starting" : "overdue",
  };
}
