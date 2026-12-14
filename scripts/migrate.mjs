// Splits app-format game files (games/<slug>.json, or any paths given) into sources/<slug>/:
// game.json plus one links/<id>.json per resource, numbered to keep the current order.
// Links already in sources are left alone, so it is safe to run twice.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalLink, gamesDir, linkId, serialize, sourcesDir } from "./lib.mjs";

const args = process.argv.slice(2);
const files = args.length ? args : readdirSync(gamesDir).filter((f) => f.endsWith(".json")).map((f) => join(gamesDir, f));

for (const file of files) {
  const g = JSON.parse(readFileSync(file, "utf8"));
  const dir = join(sourcesDir, g.slug);
  mkdirSync(join(dir, "links"), { recursive: true });
  const metaPath = join(dir, "game.json");
  if (!existsSync(metaPath)) {
    const meta = { slug: g.slug, name: g.name };
    if (g.steamAppId != null) meta.steamAppId = g.steamAppId;
    if (g.msStoreId != null) meta.msStoreId = g.msStoreId;
    if (g.aliases?.length) meta.aliases = [...g.aliases];
    meta.sections = g.sections.map((s) => s.title);
    writeFileSync(metaPath, serialize(meta));
  }
  let added = 0;
  for (const s of g.sections) {
    s.resources.forEach((r, i) => {
      const path = join(dir, "links", `${linkId(r.url)}.json`);
      if (existsSync(path)) return;
      writeFileSync(path, serialize(canonicalLink({ ...r, section: s.title, order: i + 1 })));
      added++;
    });
  }
  console.log(`${g.slug}: ${added} links`);
}
