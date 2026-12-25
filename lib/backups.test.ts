import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as download } from "@/app/api/backups/[name]/route";
import { getBackupState } from "@/lib/backups";

let role: string | null = null;
vi.mock("@/auth", () => ({ auth: async () => role && { user: { id: "somebody", role } } }));

const start = process.cwd();
const site = fs.mkdtempSync(path.join(os.tmpdir(), "jass-backups-"));
const NOW = Date.UTC(2026, 4, 10, 12);
const HOUR = 60 * 60 * 1000;

const have = (...names: string[]) => {
  fs.mkdirSync("backups", { recursive: true });
  for (const name of names) fs.writeFileSync(path.join("backups", name), "");
};

beforeEach(() => {
  process.chdir(start);
  fs.rmSync(site, { recursive: true, force: true });
  fs.mkdirSync(site);
  process.chdir(site);
  vi.stubEnv("DATABASE_URL", "file:data/site.db");
});
afterAll(() => {
  process.chdir(start);
  fs.rmSync(site, { recursive: true, force: true });
});

describe("what the site says about its backups", () => {
  it("names the newest one and counts them by kind, but no unfinished copy", async () => {
    have("dev-20260509-031200.db", "dev-20260510-031205.db", "before-update-20260501-100000.db", "dev-20260510-110000.db.partial", "notes.txt");
    const state = await getBackupState(NOW);
    expect(state).toMatchObject({ daily: 2, beforeUpdate: 1, beforeRestore: 0, state: "fine" });
    expect(state?.copies.map(({ name }) => name)).toEqual(["dev-20260510-031205.db", "dev-20260509-031200.db", "before-update-20260501-100000.db"]);
    expect(state?.copies[0].time).toEqual(new Date("2026-05-10T03:12:05Z"));
  });

  it("warns when the daily copies have stopped, however new the others are", async () => {
    have("dev-20260508-115900.db", "before-update-20260510-110000.db");
    expect((await getBackupState(NOW, 3 * HOUR))?.state).toBe("overdue");
    have("dev-20260508-120000.db");
    expect((await getBackupState(NOW, 3 * HOUR))?.state).toBe("fine");
  });

  it("gives a site that was just started time for its next one", async () => {
    expect((await getBackupState(NOW, HOUR))?.state).toBe("starting");
    expect((await getBackupState(NOW, 3 * HOUR))?.state).toBe("overdue");
    have("dev-20260401-031200.db");
    expect((await getBackupState(NOW, HOUR))?.state).toBe("starting");
    expect((await getBackupState(NOW, 3 * HOUR))?.state).toBe("overdue");
  });

  it("says nothing where nobody makes any, as on a developer's computer", async () => {
    vi.stubEnv("DATABASE_URL", "file:./prisma/dev.db");
    have("dev-20200101-000000.db");
    expect(await getBackupState(NOW)).toBeNull();
  });
});

describe("downloading a backup", () => {
  const NAME = "dev-20260510-031205.db";
  const get = (name: string) => download(new Request("http://localhost/"), { params: Promise.resolve({ name }) });

  it("is for owners and developers only", async () => {
    have(NAME);
    fs.writeFileSync(path.join("backups", NAME), "the database");
    for (role of [null, "ADMIN", "VISITOR"]) expect((await get(NAME)).status).toBe(401);
    for (role of ["OWNER", "DEVELOPER"]) {
      const answer = await get(NAME);
      expect(await answer.text()).toBe("the database");
      expect(Object.fromEntries(answer.headers)).toMatchObject({ "cache-control": "no-store", "content-length": "12", "content-disposition": `attachment; filename="${NAME}"` });
    }
  });

  it("hands out nothing but backups", async () => {
    role = "OWNER";
    have("notes.txt", `${NAME}.partial`);
    fs.mkdirSync("data");
    fs.writeFileSync("data/site.db", "live");
    for (const name of ["notes.txt", `${NAME}.partial`, NAME, "../data/site.db", `../backups/${NAME}`, `${NAME}\n`, ""]) expect((await get(name)).status).toBe(404);
    fs.symlinkSync("../data/site.db", path.join("backups", NAME));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await get(NAME)).status).toBe(500);
    log.mockRestore();
  });
});
