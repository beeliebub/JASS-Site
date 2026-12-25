import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    /** A migrated, empty database that every test file copies for itself. */
    databaseTemplate: string;
  }
}

/**
 * Tests never touch prisma/dev.db: they create and delete accounts, pages and
 * keys. Their databases live in a folder of their own outside the project,
 * which is removed after the run.
 */
export default function setup(project: TestProject) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "jass-test-"));
  const template = path.join(folder, "template.db");
  // --no-turbofan runs WASM-dependent Prisma correctly on this machine's
  // Node install -- see CLAUDE.md's "Known environment issue" section. It
  // must be passed directly to this node invocation, not via npx/npm.
  execFileSync(process.execPath, ["--no-turbofan", "node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: `file:${template}` },
    stdio: ["ignore", "ignore", "inherit"],
  });
  project.provide("databaseTemplate", template);

  return () => {
    // Windows keeps a file locked for a moment after its connection closes.
    fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
}
