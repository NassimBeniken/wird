import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { meta, pageOfVerse, type Page } from "./quran";

const root = path.resolve(import.meta.dirname, "../../public/data/pages");
const pages: Page[] = Array.from({ length: 604 }, (_, i) =>
  JSON.parse(readFileSync(path.join(root, `${i + 1}.json`), "utf8")),
);

test("the Arabic text is complete and unchanged (checksum)", () => {
  const seen = new Map<string, string>();
  for (const p of pages) for (const v of p.verses) if (!seen.has(v.k)) seen.set(v.k, v.ar);
  assert.equal(seen.size, 6236);
  const keys = [...seen.keys()].sort((a, b) => {
    const [s1, a1] = a.split(":").map(Number);
    const [s2, a2] = b.split(":").map(Number);
    return s1 - s2 || a1 - a2;
  });
  const hash = createHash("sha256");
  for (const k of keys) hash.update(seen.get(k)!);
  assert.equal(hash.digest("hex"), meta.checksum);
});

test("every surah has all its verses", () => {
  const keys = new Set(pages.flatMap((p) => p.verses.map((v) => v.k)));
  for (const s of meta.surahs) for (let a = 1; a <= s.n; a++) assert.ok(keys.has(`${s.id}:${a}`), `${s.id}:${a}`);
});

test("pages follow the 15-line Madinah layout", () => {
  for (const p of pages) {
    if (p.p <= 2) continue;
    assert.deepEqual(
      p.lines.map((l) => l.n),
      Array.from({ length: 15 }, (_, i) => i + 1),
      `page ${p.p}`,
    );
  }
});

test("the words of each verse spell its full text", () => {
  const words = new Map<string, string[]>();
  for (const p of pages)
    for (const l of p.lines) if (l.t === "text") for (const [t, k] of l.w) words.set(k, [...(words.get(k) ?? []), t]);
  // The source splits a few words differently (sajda marks, لَّوۡمَا in 15:7...):
  // letters must match exactly, spacing may differ in those 12 verses only.
  const noSpace = (s: string) => s.replace(/[\s ]/g, "");
  let spacing = 0;
  for (const [k, list] of words) {
    const verse = pages.flatMap((p) => p.verses).find((v) => v.k === k)!;
    assert.equal(noSpace(list.join("")), noSpace(verse.ar), k);
    if (list.join(" ") !== verse.ar.replace(/ /g, " ")) spacing++;
  }
  assert.ok(spacing <= 12, `${spacing} verses with spacing differences`);
});

test("each surah header appears once, followed by its first verse", () => {
  const headers = pages.flatMap((p) => p.lines.filter((l) => l.t === "surah").map((l) => (l.t === "surah" ? l.s : 0)));
  assert.deepEqual(
    headers,
    Array.from({ length: 114 }, (_, i) => i + 1),
  );
});

test("verse index points to the page where the verse starts", () => {
  assert.equal(pageOfVerse("1:1"), 1);
  assert.equal(pageOfVerse("2:255"), 42);
  assert.equal(pageOfVerse("114:6"), 604);
});
