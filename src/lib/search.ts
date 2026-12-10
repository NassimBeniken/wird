import { normalize } from "./quran";

export type Hit = { key: string; page: number; fr: string; score: number };

type Entry = { key: string; page: number; fr: string; plain: string };

let index: Promise<Entry[]> | null = null;

/** The French text of every verse, fetched the first time someone searches it (about 340 KB). */
function loadIndex(): Promise<Entry[]> {
  index ??= fetch("/data/search-fr.json")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<[string, number, string][]>;
    })
    .then((rows) => rows.map(([key, page, fr]) => ({ key, page, fr, plain: ` ${plainText(fr)} ` })))
    .catch((e) => {
      index = null;
      throw e;
    });
  return index;
}

/** Lower case, no accents, words separated by single spaces. */
export function plainText(s: string): string {
  return normalize(s.replace(/[’'\-]/g, " "))
    .replace(/:/g, " ")
    .replace(/\s+/g, " ");
}

/** Query words worth searching: two letters or more ("la", "de" alone are skipped when there are others). */
export function queryWords(query: string): string[] {
  const words = plainText(query).split(" ").filter(Boolean);
  const long = words.filter((w) => w.length > 2);
  return long.length > 0 ? long : words.filter((w) => w.length > 1);
}

/**
 * Verses whose French text contains every word of the query, as the start of
 * a word ("patien" finds "patience" and "patients"). Exact phrases rank first.
 */
export async function searchVerses(query: string, limit = 60): Promise<{ hits: Hit[]; total: number }> {
  const words = queryWords(query);
  if (words.length === 0) return { hits: [], total: 0 };
  const phrase = ` ${words.join(" ")}`;
  const entries = await loadIndex();
  const hits: Hit[] = [];
  for (const e of entries) {
    if (!words.every((w) => e.plain.includes(` ${w}`))) continue;
    let score = 0;
    for (const w of words) score += e.plain.includes(` ${w} `) ? 2 : 1;
    if (words.length > 1 && e.plain.includes(phrase)) score += 5;
    hits.push({ key: e.key, page: e.page, fr: e.fr, score });
  }
  hits.sort((a, b) => b.score - a.score);
  return { hits: hits.slice(0, limit), total: hits.length };
}

/** Splits text into parts, marking the words of the query, for highlighting. */
export function highlight(text: string, words: string[]): { text: string; hit: boolean }[] {
  if (words.length === 0) return [{ text, hit: false }];
  const parts: { text: string; hit: boolean }[] = [];
  // Match on a plain copy, letter for letter, so accents stay in what is shown.
  const plain = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const folded = plain.length === text.length ? plain : null;
  const re = new RegExp(`(^|[^a-z0-9])(${words.map(escape).join("|")})[a-z0-9]*`, "g");
  let last = 0;
  if (!folded) return [{ text, hit: false }];
  for (const m of folded.matchAll(re)) {
    const start = (m.index ?? 0) + m[1].length;
    const end = (m.index ?? 0) + m[0].length;
    if (start > last) parts.push({ text: text.slice(last, start), hit: false });
    parts.push({ text: text.slice(start, end), hit: true });
    last = end;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
