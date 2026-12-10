"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PageTitle } from "@/components/app-shell";
import { Segmented } from "@/components/segmented";
import { juzProgress } from "@/lib/progress";
import { juzList, parseKey, parseVerseQuery, placeLabel, searchSurahs, surah, toArabicNumber } from "@/lib/quran";
import { useHydrated, useStore } from "@/lib/store";
import { highlight, queryWords, searchVerses, type Hit } from "@/lib/search";

export function SurahIndex() {
  const [tab, setTab] = useState<"sourates" | "juz">("sourates");
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchSurahs(query), [query]);
  const verseKey = parseVerseQuery(query);
  const state = useStore((s) => s);
  const hydrated = useHydrated();
  const progress = hydrated ? juzProgress(state) : Array(30).fill(0);

  return (
    <main className="mx-auto max-w-2xl">
      <PageTitle title="Le Coran" />
      <div className="sticky top-0 z-20 space-y-3 bg-background/95 px-5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-3 backdrop-blur-md">
        <Segmented
          label="Parcourir par"
          value={tab}
          onChange={setTab}
          options={[
            { value: "sourates", label: "Sourates" },
            { value: "juz", label: "Juz" },
          ]}
        />
        {tab === "sourates" && (
          <label className="flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-lapis">
            <Search className="size-[18px] text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Sourate, verset (2:255) ou mot (patience)"
              className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
              inputMode="search"
              enterKeyHint="search"
              aria-label="Chercher une sourate, un verset ou un mot dans la traduction"
            />
          </label>
        )}
      </div>

      {tab === "sourates" ? (
        <ul className="px-2">
          {verseKey && (
            <li>
              <Link
                href={`/lire?v=${verseKey}&m=lecture`}
                className="mx-3 mb-2 flex items-center justify-between rounded-xl bg-lapis-soft px-4 py-3 text-lapis"
              >
                <span>
                  Aller au verset {verseKey}, {surah(parseKey(verseKey)[0]).tr}
                </span>
              </Link>
            </li>
          )}
          {results.map((s) => (
            <li key={s.id}>
              <Link
                href={`/lire?p=${s.pages[0]}`}
                className="flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-foreground/[0.03]"
              >
                <span className="relative flex size-10 shrink-0 items-center justify-center text-[14px] tabular-nums text-foreground">
                  <svg viewBox="0 0 40 40" className="absolute inset-0 text-gold" aria-hidden>
                    <rect x="8" y="8" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1" />
                    <rect
                      x="8"
                      y="8"
                      width="24"
                      height="24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1"
                      transform="rotate(45 20 20)"
                    />
                  </svg>
                  <span className="relative">{s.id}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-[18px]">{s.tr}</span>
                  <span className="block truncate text-[14px] text-muted-foreground">
                    {s.fr}, {s.n} versets, {placeLabel(s.place).toLowerCase()}
                  </span>
                </span>
                <span className="font-quran shrink-0 text-[1.45rem] text-foreground/85" lang="ar">
                  {s.ar}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {tab === "sourates" ? (
        <VerseResults query={query} surahCount={verseKey ? 1 : results.length} />
      ) : (
        <ul className="px-2 pb-6">
          {juzList.map((z, i) => {
            const [s, a] = parseKey(z.key);
            const pct = progress[i];
            return (
              <li key={z.n}>
                <Link
                  href={`/lire?p=${z.page}`}
                  className="flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-foreground/[0.03]"
                >
                  <span className="font-arabic w-10 shrink-0 text-center text-[1.6rem] text-gold">
                    {toArabicNumber(z.n)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-[18px]">Juz {z.n}</span>
                    <span className="block truncate text-[14px] text-muted-foreground">
                      {surah(s).tr} {a > 1 ? `verset ${a}` : ""}, page {z.page}
                    </span>
                    <span className="mt-2 block h-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <span className="block h-full bg-gold" style={{ width: `${pct * 100}%` }} />
                    </span>
                  </span>
                  <span className="w-11 shrink-0 text-right text-[13px] tabular-nums text-muted-foreground">
                    {Math.round(pct * 100)} %
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

/** Verses whose French translation contains the words typed, under the surahs. */
function VerseResults({ query, surahCount }: { query: string; surahCount: number }) {
  const deferred = useDeferredValue(query.trim());
  const words = useMemo(() => queryWords(deferred), [deferred]);
  const active = words.some((w) => w.length > 2) && !/^\d/.test(deferred);
  const [state, setState] = useState<{ q: string; hits: Hit[]; total: number; error?: boolean } | null>(null);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    searchVerses(deferred)
      .then((r) => alive && setState({ q: deferred, ...r }))
      .catch(() => alive && setState({ q: deferred, hits: [], total: 0, error: true }));
    return () => {
      alive = false;
    };
  }, [deferred, active]);

  if (!active) {
    return surahCount === 0 ? (
      <p className="px-5 py-10 text-center text-muted-foreground">
        Aucune sourate ne correspond. Essaie un numéro (36), un nom (Yasin), un verset (2:255) ou un mot (miséricorde).
      </p>
    ) : (
      <div className="h-6" />
    );
  }
  const ready = state?.q === deferred;
  return (
    <section className="px-2 pt-3 pb-6" aria-labelledby="verse-results" aria-busy={!ready}>
      <h2 id="verse-results" className="mx-3 border-t border-line pt-4 pb-2 text-[14px] text-muted-foreground">
        {!ready
          ? "Recherche dans la traduction…"
          : state.error
            ? "La recherche dans la traduction n’est pas disponible hors ligne."
            : state.total === 0
              ? `Aucun verset ne contient « ${deferred} ».`
              : `${state.total} verset${state.total > 1 ? "s" : ""} dans la traduction${state.total > state.hits.length ? `, les ${state.hits.length} plus proches` : ""}`}
      </h2>
      {ready && state.hits.length > 0 && (
        <ul>
          {state.hits.map((h) => (
            <li key={h.key}>
              <Link
                href={`/lire?v=${h.key}&m=lecture`}
                className="block rounded-xl px-3 py-3 transition-colors hover:bg-foreground/[0.03]"
              >
                <span className="block text-[13px] text-muted-foreground tabular-nums">
                  {surah(parseKey(h.key)[0]).tr}, {h.key}
                </span>
                <span className="mt-1 line-clamp-4 block font-serif text-[16.5px] leading-[1.55]">
                  {highlight(h.fr, words).map((part, i) =>
                    part.hit ? (
                      <mark key={i} className="rounded-[3px] bg-gold-soft px-0.5 text-foreground">
                        {part.text}
                      </mark>
                    ) : (
                      <span key={i}>{part.text}</span>
                    ),
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
