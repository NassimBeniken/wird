#!/usr/bin/env node
/**
 * Builds the static Quran data used by the app (public/data/*).
 *
 * Source: Quran.com API v4 (Quran Foundation)
 *   - Arabic text: KFGQPC Hafs (text_qpc_hafs), word by word
 *   - Layout: Madinah mushaf, 604 pages × 15 lines (mushaf id 5, KFGQPC Hafs)
 *   - French: Muhammad Hamidullah (translation id 31)
 *   - Phonetic reading: computed in the app from the Arabic text (src/lib/phonetic.ts)
 *
 * The Arabic text is NEVER modified: words are stored exactly as returned.
 * Run: node scripts/build-data.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const API = "https://api.quran.com/api/v4";
const OUT = path.resolve(import.meta.dirname, "..", "public", "data");
const MUSHAF = 5;
const TR_FR = 31;

async function get(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (res.ok) return res.json();
      if (res.status < 500 && res.status !== 429) throw new Error(`${res.status} ${url}`);
    } catch (e) {
      if (i === tries - 1) throw e;
    }
    await new Promise((r) => setTimeout(r, 800 * (i + 1)));
  }
  throw new Error(`failed ${url}`);
}

function cleanTranslation(html) {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// NOTE: the API returns inconsistent page/line numbers when the word text is
// requested in the same call, so layout and text are fetched separately and
// joined on the word id.
async function pageVerses(p) {
  const layout = await get(
    `${API}/verses/by_page/${p}?words=true&mushaf=${MUSHAF}` +
      `&word_fields=line_number,page_number` +
      `&translations=${TR_FR}&per_page=50`,
  );
  const text = await get(
    `${API}/verses/by_page/${p}?words=true&mushaf=${MUSHAF}` +
      `&word_fields=text_qpc_hafs&fields=text_qpc_hafs&per_page=50`,
  );
  if (layout.pagination.next_page) throw new Error(`page ${p} has more than 50 verses`);
  const wordText = new Map();
  const verseText = new Map();
  for (const v of text.verses) {
    verseText.set(v.verse_key, v.text_qpc_hafs);
    for (const w of v.words) wordText.set(w.id, w.text_qpc_hafs);
  }
  return layout.verses.map((v) => {
    if (!verseText.has(v.verse_key)) throw new Error(`missing text ${v.verse_key}`);
    return {
      ...v,
      text_qpc_hafs: verseText.get(v.verse_key),
      words: v.words.map((w) => {
        if (!wordText.has(w.id)) throw new Error(`missing word ${w.id}`);
        if (w.page_number !== p) throw new Error(`word ${w.id} on page ${w.page_number} != ${p}`);
        return { ...w, text_qpc_hafs: wordText.get(w.id) };
      }),
    };
  });
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

const { chapters } = await get(`${API}/chapters?language=fr`);
console.log(`chapters: ${chapters.length}`);

const byPage = await pool(
  Array.from({ length: 604 }, (_, i) => i + 1),
  6,
  async (p) => {
    const v = await pageVerses(p);
    if (p % 50 === 0) process.stdout.write(` ${p}`);
    return v.map((verse) => ({ ...verse, _page: p }));
  },
);
console.log();

// Deduplicate verses (a verse spanning two pages is returned by both) and
// keep only the words that sit on the requested page.
const verseByKey = new Map();
const wordsSeen = new Set();
for (const list of byPage) {
  for (const v of list) {
    if (!verseByKey.has(v.verse_key)) verseByKey.set(v.verse_key, { ...v, words: [] });
    const target = verseByKey.get(v.verse_key);
    for (const w of v.words) {
      if (wordsSeen.has(w.id)) continue;
      wordsSeen.add(w.id);
      target.words.push(w);
    }
  }
}
const all = [[...verseByKey.values()].sort((a, b) => a.id - b.id)];
for (const v of all[0]) v.words.sort((a, b) => a.id - b.id);

/** pages[p] = { lines: Map<line, words[]>, verses: [] } */
const pages = Array.from({ length: 605 }, () => ({ lines: new Map(), verses: new Map() }));
const juzStart = {};
const hizbStart = {};
let verseCount = 0;
let wordCount = 0;
const hash = createHash("sha256");
const versePages = {};
let bismillah = "";

for (const chVerses of all) {
  for (const v of chVerses) {
    verseCount++;
    hash.update(v.text_qpc_hafs);
    const [s, a] = v.verse_key.split(":").map(Number);
    if (!juzStart[v.juz_number]) juzStart[v.juz_number] = { page: v.page_number, key: v.verse_key };
    if (!hizbStart[v.hizb_number]) hizbStart[v.hizb_number] = { page: v.page_number, key: v.verse_key };
    (versePages[s] ??= [])[a - 1] = v.page_number;
    if (v.verse_key === "1:1") {
      bismillah = v.words
        .filter((w) => w.char_type_name !== "end")
        .map((w) => w.text_qpc_hafs)
        .join(" ");
    }
    const fr = v.translations.find((t) => t.resource_id === TR_FR);
    const verse = {
      k: v.verse_key,
      s,
      a,
      j: v.juz_number,
      h: v.hizb_number,
      r: v.rub_el_hizb_number,
      sj: v.sajdah_number ? 1 : 0,
      ar: v.text_qpc_hafs,
      fr: cleanTranslation(fr?.text ?? ""),
    };
    // A verse may span two pages: it is listed on every page it appears on.
    pages[v.page_number].verses.set(v.verse_key, verse);
    for (const w of v.words) {
      wordCount++;
      const p = pages[w.page_number];
      p.verses.set(v.verse_key, verse);
      if (!p.lines.has(w.line_number)) p.lines.set(w.line_number, []);
      // [text, verseKey, isVerseEnd]
      p.lines
        .get(w.line_number)
        .push(w.char_type_name === "end" ? [w.text_qpc_hafs, v.verse_key, 1] : [w.text_qpc_hafs, v.verse_key]);
    }
  }
}

// Surah starts: which page/line the header goes on.
const firstVersePage = {};
for (let p = 1; p <= 604; p++) {
  for (const [, words] of [...pages[p].lines].sort((a, b) => a[0] - b[0])) {
    for (const [, key] of words) {
      const [s, a] = key.split(":").map(Number);
      if (a === 1 && !firstVersePage[s]) firstVersePage[s] = p;
    }
  }
}

await mkdir(path.join(OUT, "pages"), { recursive: true });
const headerPlaced = new Set();
const bismPlaced = new Set();

for (let p = 1; p <= 604; p++) {
  const page = pages[p];
  const used = [...page.lines.keys()].sort((a, b) => a - b);
  const lines = [];
  // Find empty line slots and attribute them to the surah that starts next.
  const maxLine = p <= 2 ? Math.max(...used) : 15;
  const minLine = 1;
  let pending = [];
  const flush = (surah, atPageEnd) => {
    if (!pending.length) return;
    const bism = surah !== 1 && surah !== 9;
    const slots = [];
    if (!headerPlaced.has(surah)) {
      slots.push("surah");
      headerPlaced.add(surah);
    }
    if (bism && !bismPlaced.has(surah) && (slots.length < pending.length || !atPageEnd)) {
      slots.push("bismillah");
      bismPlaced.add(surah);
    }
    pending.forEach((n, i) => {
      const t = slots[i] ?? "blank";
      lines.push(t === "blank" ? { n, t } : { n, t, s: surah });
    });
    pending = [];
  };
  for (let n = minLine; n <= maxLine; n++) {
    const words = page.lines.get(n);
    if (!words) {
      pending.push(n);
      continue;
    }
    const firstKey = words[0][1];
    const [s, a] = firstKey.split(":").map(Number);
    if (pending.length) flush(a === 1 ? s : s + 1, false);
    lines.push({ n, t: "text", w: words });
  }
  if (pending.length) {
    // Trailing empty lines: header of the surah starting on the next page.
    const lastKey = [...page.lines.entries()]
      .sort((a, b) => a[0] - b[0])
      .at(-1)[1]
      .at(-1)[1];
    flush(Number(lastKey.split(":")[0]) + 1, true);
  }
  lines.sort((a, b) => a.n - b.n);
  const verses = [...page.verses.values()];
  const firstKey = page.lines.get(used[0])[0][1];
  const meta = verses[0] ?? null;
  await writeFile(
    path.join(OUT, "pages", `${p}.json`),
    JSON.stringify({ p, j: meta?.j ?? null, first: firstKey, lines, verses }),
  );
}

const surahs = chapters.map((c) => ({
  id: c.id,
  ar: c.name_arabic,
  tr: c.name_simple,
  fr: c.translated_name.name,
  n: c.verses_count,
  place: c.revelation_place === "makkah" ? "makkah" : "madinah",
  order: c.revelation_order,
  pages: [firstVersePage[c.id] ?? c.pages[0], c.pages[1]],
  bism: c.bismillah_pre,
}));

const juz = Array.from({ length: 30 }, (_, i) => ({
  n: i + 1,
  page: juzStart[i + 1].page,
  key: juzStart[i + 1].key,
}));
const hizb = Array.from({ length: 60 }, (_, i) => ({
  n: i + 1,
  page: hizbStart[i + 1].page,
  key: hizbStart[i + 1].key,
}));

const checksum = hash.digest("hex");
await writeFile(
  path.join(OUT, "..", "..", "src", "data", "meta.json"),
  JSON.stringify({
    pages: 604,
    verses: verseCount,
    words: wordCount,
    checksum,
    bismillah,
    surahs,
    juz,
    hizb,
    vp: surahs.map((x) => versePages[x.id]),
  }),
);
console.log({ verseCount, wordCount, checksum });
