// Pull requests must not edit the built files: they are rebuilt on main after each merge, and two
// PRs that both edit them are exactly what used to conflict. Usage: node scripts/guard.mjs <base-ref>
import { execFileSync } from "node:child_process";

const base = process.argv[2];
if (!base) {
  console.error("Usage: node scripts/guard.mjs <base-ref>");
  process.exit(2);
}
const changed = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);
const built = changed.filter((p) => p === "index.json" || /^games\/[^/]+\.json$/.test(p));
if (built.length) {
  for (const p of built) console.error(`${p}: built file, edit sources/ instead (it is rebuilt after merge)`);
  process.exit(1);
}
console.log(`No built files changed (${changed.length} files checked).`);
