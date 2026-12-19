// Runs the data-isolation tests against the database in .env.local. It creates temporary users and deletes them afterwards.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
let host = "unknown";
try { host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").host; } catch { /* ignore */ }
console.log("Running isolation tests against: " + host + " (use a development project, not production)");

let bin = null;
try {
  const pkg = require.resolve("vitest/package.json");
  const p = path.join(path.dirname(pkg), "vitest.mjs");
  if (fs.existsSync(p)) bin = p;
} catch { /* fall back to npx */ }

const env = { ...process.env, RUN_ISOLATION_TESTS: "1" };
const r = bin
  ? spawnSync(process.execPath, [bin, "run", "tests/integration"], { stdio: "inherit", env })
  : spawnSync("npx vitest run tests/integration", { stdio: "inherit", env, shell: true });
process.exit(r.status ?? 1);
