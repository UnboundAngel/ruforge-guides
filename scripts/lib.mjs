// Shared by build, validate and migrate. The Worker (infra/guides/worker in RuForge) mirrors
// normalizeUrl and linkId; CI checks every link file name against linkId, so a drift shows up red.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const sourcesDir = join(root, "sources");
export const gamesDir = join(root, "games");
export const indexPath = join(root, "index.json");

const TRACKING_PARAM_RE = /^(utm_[a-z]+|fbclid|gclid|mc_eid)$/i;

export function normalizeUrl(raw) {
  const u = new URL(raw);
  u.hostname = u.hostname.replace(/\.+$/, "");
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING_PARAM_RE.test(key)) u.searchParams.delete(key);
  }
  u.hash = "";
  u.pathname = u.pathname.replace(/\/index\.(html?|php)$/i, "/");
  if (u.pathname !== "/") u.pathname = u.pathname.replace(/\/+$/, "");
  return u.toString();
}

/** File name stem of a link: the same URL in the same game always lands on the same path. */
export function linkId(url) {
  return createHash("sha256").update(normalizeUrl(url)).digest("hex").slice(0, 10);
}

export function serialize(value) {
  return JSON.stringify(value, null, 2) + "\n";
}

export function canonicalLink(l) {
  const out = { section: l.section, url: l.url, name: l.name, line: l.line, open: l.open };
  if (l.credit) out.credit = l.credit;
  if (l.order != null) out.order = l.order;
  if (l.added) out.added = l.added;
  return out;
}

/** Every game folder with its parsed files. Parse errors are returned, not thrown, so validate can list them all. */
export function readSources() {
  const games = [];
  const errors = [];
  if (!existsSync(sourcesDir)) return { games, errors };
  for (const slug of readdirSync(sourcesDir).sort()) {
    const dir = join(sourcesDir, slug);
    const where = `sources/${slug}`;
    const game = { slug, where, meta: null, links: [], extra: [] };
    for (const name of readdirSync(dir).sort()) {
      if (name === "game.json" || name === "links") continue;
      game.extra.push(`${where}/${name}`);
    }
    try {
      game.meta = JSON.parse(readFileSync(join(dir, "game.json"), "utf8"));
    } catch (e) {
      errors.push(`${where}/game.json: ${e.code === "ENOENT" ? "missing" : `invalid JSON (${e.message})`}`);
    }
    const linksDir = join(dir, "links");
    const files = existsSync(linksDir) ? readdirSync(linksDir).sort() : [];
    for (const file of files) {
      const path = `${where}/links/${file}`;
      if (!file.endsWith(".json")) {
        game.extra.push(path);
        continue;
      }
      try {
        game.links.push({ file, path, data: JSON.parse(readFileSync(join(linksDir, file), "utf8")) });
      } catch (e) {
        errors.push(`${path}: invalid JSON (${e.message})`);
      }
    }
    games.push(game);
  }
  return { games, errors };
}

const sectionKey = (title) => title.trim().toLowerCase();

// Ordered links first (by number), then by when they were added, then by URL so the output never
// depends on file system order.
function compareLinks(a, b) {
  const ao = a.order ?? Infinity;
  const bo = b.order ?? Infinity;
  if (ao !== bo) return ao - bo;
  const aa = a.added ?? "";
  const ba = b.added ?? "";
  if (aa !== ba) return aa < ba ? -1 : 1;
  return a.url < b.url ? -1 : a.url > b.url ? 1 : 0;
}

/** The app-facing games/<slug>.json for one source folder, or null when it has no links yet. */
export function buildGame(meta, links) {
  const sorted = links.map((l) => l.data).sort(compareLinks);
  if (!sorted.length) return null;
  const groups = new Map();
  for (const l of sorted) {
    const key = sectionKey(l.section);
    if (!groups.has(key)) groups.set(key, { title: l.section, resources: [] });
    const r = { url: l.url, name: l.name, line: l.line, open: l.open };
    if (l.credit) r.credit = l.credit;
    groups.get(key).resources.push(r);
  }
  const listed = (meta.sections ?? []).map(sectionKey);
  for (const [key, g] of groups) {
    const at = listed.indexOf(key);
    if (at >= 0) g.title = meta.sections[at];
  }
  const rank = (key) => {
    const at = listed.indexOf(key);
    return at >= 0 ? at : listed.length;
  };
  // Map keeps first-seen order, so unlisted sections stay oldest first; the sort is stable.
  const sections = [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([, g]) => g);

  const out = { slug: meta.slug, name: meta.name };
  if (meta.steamAppId != null) out.steamAppId = meta.steamAppId;
  if (meta.msStoreId != null) out.msStoreId = meta.msStoreId;
  if (Array.isArray(meta.aliases) && meta.aliases.length) out.aliases = [...meta.aliases];
  out.sections = sections;
  return out;
}

export function indexEntry(game) {
  const e = { slug: game.slug, name: game.name };
  if (game.steamAppId != null) e.steamAppId = game.steamAppId;
  if (game.msStoreId != null) e.msStoreId = game.msStoreId;
  if (game.aliases?.length) e.aliases = [...game.aliases];
  return e;
}

/** Built files keyed by repo path: index.json plus games/<slug>.json for every game with links. */
export function buildAll(games) {
  const files = new Map();
  const entries = [];
  for (const g of games) {
    if (!g.meta) continue;
    const built = buildGame(g.meta, g.links);
    if (!built) continue;
    files.set(`games/${built.slug}.json`, serialize(built));
    entries.push(indexEntry(built));
  }
  entries.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  files.set("index.json", serialize({ version: 1, games: entries }));
  return files;
}
