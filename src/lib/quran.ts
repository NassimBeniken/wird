import metaJson from "@/data/meta.json";

export type Word = [text: string, verseKey: string, isEnd?: 1];

export type Line =
  | { n: number; t: "text"; w: Word[] }
  | { n: number; t: "surah"; s: number }
  | { n: number; t: "bismillah"; s: number }
  | { n: number; t: "blank" };

export type Verse = {
  k: string;
  s: number;
  a: number;
  j: number;
  h: number;
  r: number;
  sj: 0 | 1;
  ar: string;
  fr: string;
};

export type Page = {
  p: number;
  j: number;
  first: string;
  lines: Line[];
  verses: Verse[];
};

export type Surah = {
  id: number;
  ar: string;
  tr: string;
  fr: string;
  n: number;
  place: "makkah" | "madinah";
  order: number;
  pages: [number, number];
  bism: boolean;
};

type Meta = {
  pages: number;
  verses: number;
  words: number;
  checksum: string;
  bismillah: string;
  surahs: Surah[];
  juz: { n: number; page: number; key: string }[];
  hizb: { n: number; page: number; key: string }[];
  vp: number[][];
};

export const meta = metaJson as Meta;
export const TOTAL_PAGES = 604;
export const surahs = meta.surahs;
export const juzList = meta.juz;

export function surah(id: number): Surah {
  return meta.surahs[id - 1];
}

export function parseKey(key: string): [number, number] {
  const [s, a] = key.split(":").map(Number);
  return [s, a];
}

export function pageOfVerse(key: string): number {
  const [s, a] = parseKey(key);
  return meta.vp[s - 1]?.[a - 1] ?? 1;
}

/** Juz that contains this page (the juz in which the page starts). */
export function juzOfPage(page: number): number {
  let j = 1;
  for (const z of meta.juz) if (z.page <= page) j = z.n;
  return j;
}

/** Page range [start, end] of a juz. Pages shared between two juz count for the first. */
export function juzPages(n: number): [number, number] {
  const start = meta.juz[n - 1].page;
  const next = meta.juz[n]?.page ?? TOTAL_PAGES + 1;
  return [start, Math.max(start, next - 1)];
}

/** Surah whose text is at the top of the page. */
export function surahOfPage(page: number): Surah {
  let current = meta.surahs[0];
  for (const s of meta.surahs) {
    if (s.pages[0] <= page) current = s;
    else break;
  }
  return current;
}

const cache = new Map<number, Promise<Page>>();
const resolved = new Map<number, Page>();

/** The page if it is already loaded, without waiting. */
export function pageIfLoaded(p: number): Page | null {
  return resolved.get(p) ?? null;
}

export function loadPage(p: number): Promise<Page> {
  const page = Math.min(Math.max(1, Math.round(p)), TOTAL_PAGES);
  let hit = cache.get(page);
  if (!hit) {
    hit = fetch(`/data/pages/${page}.json`).then((r) => {
      if (!r.ok) throw new Error(`Page ${page} introuvable (${r.status})`);
      return r.json() as Promise<Page>;
    });
    hit.then(
      (data) => resolved.set(page, data),
      () => {},
    );
    hit.catch(() => cache.delete(page));
    cache.set(page, hit);
  }
  return hit;
}

export function prefetchPages(pages: number[]) {
  for (const p of pages) if (p >= 1 && p <= TOTAL_PAGES) void loadPage(p).catch(() => {});
}

const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
export function toArabicNumber(n: number): string {
  return String(n).replace(/\d/g, (d) => arabicDigits[Number(d)]);
}

export function placeLabel(place: Surah["place"]): string {
  return place === "makkah" ? "Mecquoise" : "Médinoise";
}

/** Search surahs by number, French name, transliteration or Arabic name. */
export function searchSurahs(query: string): Surah[] {
  const q = normalize(query);
  if (!q) return meta.surahs;
  const n = Number(q);
  return meta.surahs.filter(
    (s) =>
      (Number.isInteger(n) && s.id === n) ||
      normalize(s.tr).includes(q) ||
      normalize(s.fr).includes(q) ||
      s.ar.includes(query.trim()),
  );
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9: ]/g, "")
    .trim();
}

/** "2:255" or "2 255" → verse key, if valid. */
export function parseVerseQuery(query: string): string | null {
  const m = query.trim().match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  if (!m) return null;
  const s = Number(m[1]);
  const a = Number(m[2]);
  const sur = meta.surahs[s - 1];
  if (!sur || a < 1 || a > sur.n) return null;
  return `${s}:${a}`;
}

/** Curated verses for the home screen: complete, self-standing meanings. */
const DAILY_VERSES = [
  "2:152",
  "2:153",
  "2:186",
  "2:255",
  "2:286",
  "3:8",
  "3:139",
  "3:173",
  "3:190",
  "6:162",
  "7:23",
  "7:56",
  "9:51",
  "13:28",
  "14:7",
  "16:97",
  "16:128",
  "17:80",
  "20:114",
  "21:87",
  "23:118",
  "25:74",
  "29:69",
  "33:41",
  "39:10",
  "39:53",
  "40:60",
  "41:30",
  "42:19",
  "49:13",
  "50:16",
  "55:13",
  "57:4",
  "59:22",
  "67:2",
  "93:5",
  "94:5",
  "112:1",
];

export function verseOfDay(date = new Date()): string {
  const start = Date.UTC(2026, 0, 1);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000);
  const i = ((day % DAILY_VERSES.length) + DAILY_VERSES.length) % DAILY_VERSES.length;
  return DAILY_VERSES[i];
}

export async function loadVerse(key: string): Promise<Verse | undefined> {
  const page = await loadPage(pageOfVerse(key));
  return page.verses.find((v) => v.k === key);
}
