// Rebuilds the files the app reads (index.json and games/<slug>.json) from sources/.
// CI runs this after every merge to main and commits the result; pull requests never touch
// these files, so two pending submissions can always both merge. `--check` exits 1 when stale.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAll, gamesDir, readSources, root } from "./lib.mjs";

function currentFiles() {
  const files = new Map();
  let names = [];
  try {
    names = readdirSync(gamesDir).filter((f) => f.endsWith(".json"));
  } catch {}
  for (const f of names) files.set(`games/${f}`, readFileSync(join(gamesDir, f), "utf8").replace(/\r\n/g, "\n"));
  try {
    files.set("index.json", readFileSync(join(root, "index.json"), "utf8").replace(/\r\n/g, "\n"));
  } catch {}
  return files;
}

export function diffBuilt() {
  const { games, errors } = readSources();
  if (errors.length) throw new Error(errors.join("\n"));
  const next = buildAll(games);
  const now = currentFiles();
  const write = [...next].filter(([p, text]) => now.get(p) !== text).map(([p]) => p);
  const remove = [...now.keys()].filter((p) => !next.has(p));
  return { next, write, remove };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { next, write, remove } = diffBuilt();
  if (process.argv.includes("--check")) {
    if (write.length || remove.length) {
      for (const p of [...write, ...remove]) console.error(`stale: ${p}`);
      console.error("Built files are out of date. Run: node scripts/build.mjs");
      process.exit(1);
    }
    console.log("Built files are up to date.");
  } else {
    mkdirSync(gamesDir, { recursive: true });
    for (const p of write) writeFileSync(join(root, p), next.get(p));
    for (const p of remove) rmSync(join(root, p));
    console.log(`Wrote ${write.length}, removed ${remove.length}.`);
  }
}
