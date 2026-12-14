// Prints the file name a link should have: node scripts/link-id.mjs <url>
import { linkId } from "./lib.mjs";

const url = process.argv[2];
if (!url) {
  console.error("Usage: node scripts/link-id.mjs <url>");
  process.exit(2);
}
console.log(`${linkId(url)}.json`);
