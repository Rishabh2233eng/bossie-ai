// Combines all migrations, in order, into one file for a NEW production Supabase project.
import fs from "node:fs";
const dir = "supabase/migrations";
const files = fs.readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
let out = "-- Bossie AI production setup (generated). Run ONCE on a NEW, empty project.\n";
for (const f of files) {
  const t = fs.readFileSync(dir + "/" + f, "utf8").trim();
  if (t.length < 50) { console.log("SKIPPED (empty):", f); continue; }
  out += "\n-- ===== " + f + " =====\n" + t + "\n";
  console.log("Added", f);
}
fs.writeFileSync("supabase/production-setup.sql", out);
console.log("Wrote supabase/production-setup.sql");
