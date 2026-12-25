import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { inject, vi } from "vitest";

/**
 * Runs before the imports of every test file, and therefore before
 * lib/prisma.ts reads DATABASE_URL. Each file works on a copy of its own, so
 * that the files can run at the same time.
 */
const template = inject("databaseTemplate");
const database = path.join(path.dirname(template), `${randomUUID()}.db`);
fs.copyFileSync(template, database);
process.env.DATABASE_URL = `file:${database}`;

// auth.ts sets Auth.js up as soon as it is loaded, and every route that asks
// who is there loads it (lib/auth-guard.ts). A placeholder keeps that from
// failing in a test process, which never reads a real .env.
process.env.AUTH_SECRET ??= "test-only-placeholder-not-a-real-secret";

// Tests call the handlers of routes directly, so there is no request that Next.js could
// take these from. Without an Origin, a request counts as one of this site (lib/auth-guard.ts).
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
