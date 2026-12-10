// Builds public/data/search-fr.json from the page files: one [key, page, French]
// entry per verse, loaded only when someone searches the text.
import { readFileSync, writeFileSync } from "node:fs";

const entries = [];
for (let p = 1; p <= 604; p++) {
  const page = JSON.parse(readFileSync(new URL(`../public/data/pages/${p}.json`, import.meta.url)));
  for (const v of page.verses) {
    // A verse split over two pages appears on both: keep the page where it starts.
    if (entries.length && entries[entries.length - 1][0] === v.k) continue;
    entries.push([v.k, p, v.fr]);
  }
}
writeFileSync(new URL("../public/data/search-fr.json", import.meta.url), JSON.stringify(entries));
console.log(`${entries.length} verses indexed`);
