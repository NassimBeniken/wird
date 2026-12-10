import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { highlight, plainText, queryWords } from "./search";

test("search text ignores accents, case and apostrophes", () => {
  assert.equal(plainText("L’Être Miséricordieux"), "l etre misericordieux");
  assert.deepEqual(queryWords("la patience"), ["patience"]);
  assert.deepEqual(queryWords("de"), ["de"]);
});

test("highlight keeps accents and marks word starts only", () => {
  const parts = highlight("Soyez patients, la patience est belle. Impatient.", ["patien"]);
  assert.deepEqual(
    parts.filter((p) => p.hit).map((p) => p.text),
    ["patients", "patience"],
  );
  assert.equal(parts.map((p) => p.text).join(""), "Soyez patients, la patience est belle. Impatient.");
  assert.deepEqual(
    highlight("Le Miséricordieux", ["misericord"])
      .filter((p) => p.hit)
      .map((p) => p.text),
    ["Miséricordieux"],
  );
});

test("the search index has every verse once", () => {
  const rows = JSON.parse(readFileSync(new URL("../../public/data/search-fr.json", import.meta.url), "utf8"));
  assert.equal(rows.length, 6236);
  assert.equal(new Set(rows.map((r: [string]) => r[0])).size, 6236);
});
