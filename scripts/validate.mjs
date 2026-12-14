// CI gate for every PR and every push to main: each source file against its schema, folder name
// matches slug, link file name matches its URL, https only, no store id shared by two games, and
// the built output valid for the app.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { buildAll, linkId, normalizeUrl, readSources, root } from "./lib.mjs";

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const schema = (name) => ajv.compile(JSON.parse(readFileSync(join(root, "schema", name), "utf8")));
const checkMeta = schema("game-meta.schema.json");
const checkLink = schema("link.schema.json");
const checkGame = schema("game.schema.json");

const report = (errors, where, check) => {
  for (const err of check.errors) errors.push(`${where}${err.instancePath}: ${err.message}`);
};

function checkUrl(errors, path, raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    errors.push(`${path}: bad URL ${raw}`);
    return false;
  }
  if (u.protocol !== "https:") errors.push(`${path}: URL must be https: ${raw}`);
  if (u.username || u.password) errors.push(`${path}: URL must not carry credentials: ${raw}`);
  return true;
}

function checkLinks(errors, game) {
  const urls = new Map();
  for (const l of game.links) {
    if (!checkLink(l.data)) {
      report(errors, l.path, checkLink);
      continue;
    }
    if (!checkUrl(errors, l.path, l.data.url)) continue;
    const want = `${linkId(l.data.url)}.json`;
    if (l.file !== want) errors.push(`${l.path}: file name must be ${want} for ${l.data.url}`);
    const n = normalizeUrl(l.data.url);
    if (urls.has(n)) errors.push(`${l.path}: duplicate URL, also in ${urls.get(n)}`);
    else urls.set(n, l.path);
  }
}

const { games, errors } = readSources();
const storeIds = new Map();

for (const game of games) {
  for (const p of game.extra) errors.push(`${p}: unexpected file; only game.json and links/<id>.json belong here`);
  checkLinks(errors, game);
  if (!game.meta) continue;
  if (!checkMeta(game.meta)) {
    report(errors, `${game.where}/game.json`, checkMeta);
    game.meta = null;
    continue;
  }
  if (game.meta.slug !== game.slug) errors.push(`${game.where}/game.json: slug must be ${game.slug}`);
  for (const key of ["steamAppId", "msStoreId"]) {
    if (game.meta[key] == null) continue;
    const id = `${key}:${game.meta[key]}`;
    if (storeIds.has(id)) errors.push(`${game.where}: ${key} ${game.meta[key]} already used by ${storeIds.get(id)}`);
    else storeIds.set(id, game.where);
  }
}

if (!errors.length) {
  for (const [path, text] of buildAll(games)) {
    if (path === "index.json") continue;
    const built = JSON.parse(text);
    if (!checkGame(built)) report(errors, `built ${path}`, checkGame);
  }
}

if (errors.length) {
  for (const e of errors) console.error(e);
  process.exit(1);
}
console.log(`All source files valid (${games.length} games, ${games.reduce((n, g) => n + g.links.length, 0)} links).`);
