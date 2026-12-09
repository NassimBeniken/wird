"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PageTitle } from "@/components/app-shell";
import { Segmented } from "@/components/segmented";
import { juzProgress } from "@/lib/progress";
import { juzList, parseKey, parseVerseQuery, placeLabel, searchSurahs, surah, toArabicNumber } from "@/lib/quran";
import { useHydrated, useStore } from "@/lib/store";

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
              placeholder="Nom, numéro ou verset (2:255)"
              className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
              inputMode="search"
              enterKeyHint="search"
              aria-label="Chercher une sourate ou un verset"
            />
          </label>
        )}
      </div>

      {tab === "sourates" ? (
        <ul className="px-2 pb-6">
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
          {results.length === 0 && !verseKey && (
            <li className="px-5 py-10 text-center text-muted-foreground">
              Aucune sourate ne correspond. Essaie un numéro (36), un nom (Yasin) ou un verset (2:255).
            </li>
          )}
        </ul>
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
