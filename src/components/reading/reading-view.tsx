"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { VerseBlock, type Layers } from "@/components/verse-block";
import { usePage } from "@/lib/hooks";
import { loadPage, meta, pageOfVerse, surah, TOTAL_PAGES, type Verse } from "@/lib/quran";
import { cn } from "@/lib/utils";

type Props = {
  /** The element that scrolls (the window never does). */
  scroller: RefObject<HTMLDivElement | null>;
  startPage: number;
  startKey?: string | null;
  layers: Layers;
  arabicScale: number;
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
  /** Topmost verse on screen changed. */
  onPosition: (page: number, key: string) => void;
};

/**
 * Continuous verse-by-verse reading. Pages are appended while scrolling down
 * and prepended (with scroll compensation) while scrolling up.
 */
export function ReadingView({
  scroller,
  startPage,
  startKey: requestedKey,
  layers,
  arabicScale,
  selectedKey,
  onSelectVerse,
  onPosition,
}: Props) {
  const [range, setRange] = useState<[number, number]>(() => [startPage, Math.min(startPage + 2, TOTAL_PAGES)]);
  // Only the verse asked for when the view opens; later positions come from scrolling.
  const [startKey] = useState(requestedKey);
  const anchor = useRef<{ height: number; y: number } | null>(null);
  const ready = useRef(!startKey);
  const prepending = useRef(false);
  const positionRef = useRef(onPosition);
  useEffect(() => {
    positionRef.current = onPosition;
  });

  // Jump to the requested verse once its page is rendered.
  useEffect(() => {
    if (!startKey) return;
    const [s, a] = startKey.split(":");
    let tries = 0;
    const id = window.setInterval(() => {
      const el = document.getElementById(`v-${s}-${a}`);
      if (el || ++tries > 60) {
        window.clearInterval(id);
        // A surah opening scrolls to its header, not to the first verse below it.
        const target = a === "1" ? el?.parentElement : el;
        const box = scroller.current;
        if (target && box) box.scrollTop += target.getBoundingClientRect().top - box.getBoundingClientRect().top;
        ready.current = true;
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [startKey, scroller]);

  // Load more pages near either end of the document.
  const check = useRef(() => {});
  useLayoutEffect(() => {
    check.current = () => {
      const doc = scroller.current;
      if (!doc || !ready.current || anchor.current) return;
      const [a, b] = range;
      if (doc.scrollHeight - (doc.scrollTop + doc.clientHeight) < 1600 && b < TOTAL_PAGES) {
        setRange([a, Math.min(b + 2, TOTAL_PAGES)]);
      } else if (doc.scrollTop < 700 && a > 1 && !prepending.current) {
        // Wait for the data so the inserted page renders at its final height.
        prepending.current = true;
        loadPage(a - 1).then(
          () => {
            anchor.current = { height: doc.scrollHeight, y: doc.scrollTop };
            setRange(([x, y]) => [Math.min(x, a - 1), y]);
            prepending.current = false;
          },
          () => {
            prepending.current = false;
          },
        );
      }
    };
  });

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => check.current());
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    const id = window.setInterval(() => check.current(), 600);
    return () => {
      box.removeEventListener("scroll", onScroll);
      window.clearInterval(id);
      cancelAnimationFrame(frame);
    };
  }, [scroller]);

  // Keep the reader in place when content is inserted above.
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a) return;
    const box = scroller.current;
    const delta = box ? box.scrollHeight - a.height : 0;
    if (box && delta > 0) box.scrollTo({ top: a.y + delta, behavior: "instant" });
    anchor.current = null;
  });

  // Track the topmost visible verse.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = box.getBoundingClientRect().top + 40;
        const nodes = document.querySelectorAll<HTMLElement>("[data-reading] [data-k]");
        let best: HTMLElement | null = null;
        for (const n of nodes) {
          const r = n.getBoundingClientRect();
          if (r.bottom > y) {
            best = n;
            break;
          }
        }
        const k = best?.dataset.k;
        if (k) positionRef.current(pageOfVerse(k), k);
      });
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      box.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [scroller]);

  const pages = [];
  for (let p = range[0]; p <= range[1]; p++) pages.push(p);

  return (
    <div data-reading className="mx-auto w-full max-w-[44rem] pb-[40vh]">
      {range[0] > 1 && <p className="py-6 text-center text-sm text-muted-foreground">Page {range[0] - 1}…</p>}
      {pages.map((p) => (
        <ReadingPage
          key={p}
          n={p}
          layers={layers}
          arabicScale={arabicScale}
          selectedKey={selectedKey}
          onSelectVerse={onSelectVerse}
        />
      ))}
      {range[1] >= TOTAL_PAGES && (
        <p className="py-16 text-center font-serif text-lg text-muted-foreground">Fin du Coran. صدق الله العظيم</p>
      )}
    </div>
  );
}

function ReadingPage({
  n,
  layers,
  arabicScale,
  selectedKey,
  onSelectVerse,
}: {
  n: number;
  layers: Layers;
  arabicScale: number;
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
}) {
  const { page, error } = usePage(n);
  if (error)
    return (
      <p className="px-6 py-10 text-center text-sm text-destructive">{error}. Vérifie ta connexion et recharge.</p>
    );
  if (!page) return <div className="h-[80vh]" aria-busy />;
  const verses = page.verses.filter((v) => pageOfVerse(v.k) === n);
  return (
    <section aria-label={`Page ${n}`} data-page={n}>
      {verses.map((v) => (
        <div key={v.k}>
          {v.a === 1 && <SurahOpening verse={v} />}
          <VerseBlock
            verse={v}
            layers={layers}
            arabicScale={arabicScale}
            selected={selectedKey === v.k}
            onSelect={onSelectVerse}
          />
        </div>
      ))}
      <div className="flex items-center gap-3 px-6 py-3 text-[13px] text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="tabular-nums">{n}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
    </section>
  );
}

function SurahOpening({ verse }: { verse: Verse }) {
  const s = surah(verse.s);
  return (
    <header className={cn("px-4 pt-10 pb-4 text-center sm:px-6")}>
      <div className="surah-band mx-auto h-16 max-w-md text-[1.7rem]">
        <span className="font-quran leading-none">سُورَةُ {s.ar}</span>
      </div>
      <h2 className="mt-4 font-serif text-2xl">
        {s.tr} <span className="text-muted-foreground">({s.fr})</span>
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Sourate {s.id}, {s.n} versets, {s.place === "makkah" ? "révélée à La Mecque" : "révélée à Médine"}
      </p>
      {s.id !== 1 && s.id !== 9 && (
        <p className="font-quran mt-6 text-[1.6rem] text-[var(--ink-verse)]" dir="rtl" lang="ar">
          {meta.bismillah}
        </p>
      )}
    </header>
  );
}
