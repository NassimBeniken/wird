"use client";

import { Fragment, memo, useEffect, useState, type MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { meta, surah, toArabicNumber, type Line, type Page } from "@/lib/quran";

type Props = {
  pageNumber: number;
  page: Page | null;
  selectedKey?: string | null;
  onSelectVerse?: (key: string) => void;
  className?: string;
};

function shouldCenter(page: Page, index: number): boolean {
  if (page.p <= 2) return true;
  const line = page.lines[index];
  if (line.t !== "text") return false;
  const next = page.lines[index + 1];
  const endsSurah = !next ? page.p === 604 : next.t === "surah";
  if (!endsSurah) return false;
  const counts = page.lines.filter((l) => l.t === "text").map((l) => (l.t === "text" ? l.w.length : 0));
  const median = counts.sort((a, b) => a - b)[Math.floor(counts.length / 2)] ?? 8;
  return line.w.length < median * 0.6;
}

/** Base line width in em: most lines fit; longer ones get a slightly smaller size. */
const BASE_RATIO = 17.5;
const MIN_GAP_EM = 0.12;
/** Pages 1-2 sit in a narrower frame. */
const OPENING_RATIO = 11.5;

let measureCtx: CanvasRenderingContext2D | null = null;
let fontReady: Promise<unknown> | null = null;

/** Natural width of each text line, in em, measured with the Quran font. */
function useLineRatios(page: Page | null): (number | null)[] | null {
  const [ratios, setRatios] = useState<{ p: number; r: (number | null)[] } | null>(null);
  useEffect(() => {
    if (!page) return;
    let alive = true;
    fontReady ??= document.fonts.load('100px "KFGQPC Hafs"');
    fontReady.then(() => {
      if (!alive) return;
      measureCtx ??= document.createElement("canvas").getContext("2d");
      if (!measureCtx) return;
      measureCtx.font = '100px "KFGQPC Hafs"';
      const r = page.lines.map((l) => {
        if (l.t !== "text") return null;
        let sum = 0;
        for (const [t] of l.w) sum += measureCtx!.measureText(t).width;
        return sum / 100 + (l.w.length - 1) * MIN_GAP_EM;
      });
      setRatios({ p: page.p, r });
    });
    return () => {
      alive = false;
    };
  }, [page]);
  return ratios && page && ratios.p === page.p ? ratios.r : null;
}

function LineView({
  line,
  center,
  selectedKey,
  ratio,
  base,
}: {
  line: Line;
  center: boolean;
  selectedKey?: string | null;
  ratio?: number | null;
  base: number;
}) {
  if (line.t === "surah") {
    const s = surah(line.s);
    return (
      <div className="mushaf-line items-center justify-center px-[0.4em]" data-surah>
        <div className="surah-band h-[78%] w-full text-[0.92em]" aria-label={`Sourate ${s.tr}`}>
          <span className="font-quran leading-none">سُورَةُ {s.ar}</span>
        </div>
      </div>
    );
  }
  if (line.t === "bismillah") {
    return (
      <div className="mushaf-line justify-center" data-center>
        <span className="font-quran">{meta.bismillah}</span>
      </div>
    );
  }
  if (line.t === "blank") return <div className="mushaf-line" />;
  // The line box keeps its height (based on --fs); only the glyphs get smaller.
  const shrink = ratio && ratio > base ? base / ratio : 1;
  return (
    <div
      className="mushaf-line"
      data-text
      data-center={center || undefined}
      style={shrink < 1 ? { fontSize: `calc(var(--fs) * ${shrink.toFixed(4)})` } : undefined}
    >
      {/* The spaces don't count in the 15-line layout (flex) but let the lines wrap when enlarged. */}
      {line.w.map(([text, key, end], i) => (
        <Fragment key={i}>
          <span
            className="mushaf-word"
            data-k={key}
            data-end={end ? "" : undefined}
            data-selected={selectedKey === key ? "" : undefined}
          >
            {text}
          </span>{" "}
        </Fragment>
      ))}
    </div>
  );
}

export const MushafPage = memo(function MushafPage({ pageNumber, page, selectedKey, onSelectVerse, className }: Props) {
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-k]");
    if (target?.dataset.k && onSelectVerse) {
      e.stopPropagation();
      onSelectVerse(target.dataset.k);
    }
  };
  const s = page ? surah(Number(page.first.split(":")[0])) : null;
  const opening = pageNumber <= 2;
  const ratios = useLineRatios(page);

  return (
    <article
      className={cn("flex h-full w-full flex-col px-[3.5%] pt-2 pb-1 select-none", className)}
      aria-label={`Page ${pageNumber}`}
      data-pinch="ms"
    >
      <header
        className="font-arabic flex shrink-0 items-baseline justify-between text-[13px] text-muted-foreground"
        dir="rtl"
      >
        <span>{s ? `سورة ${s.ar}` : " "}</span>
        <span>{page ? `الجزء ${toArabicNumber(page.j)}` : ""}</span>
      </header>
      <div className="mushaf-page min-h-0 flex-1">
        <div className="mushaf-scroll flex h-full items-center justify-center" data-pinch-scroller>
          {page ? (
            <div
              className={cn(
                "mushaf-text font-quran w-full text-[var(--ink-verse)]",
                opening && "flex flex-col justify-center",
              )}
              style={opening ? { height: "auto" } : undefined}
              dir="rtl"
              onClick={onClick}
            >
              <div
                className={cn(
                  opening &&
                    "mx-auto w-[78%] rounded-[1.2em] border border-gold/60 px-[6%] py-[1.2em] outline outline-1 outline-offset-4 outline-gold/30",
                )}
              >
                {page.lines.map((line, i) => (
                  <LineView
                    key={line.n}
                    line={line}
                    center={shouldCenter(page, i)}
                    selectedKey={selectedKey}
                    ratio={ratios?.[i]}
                    base={opening ? OPENING_RATIO : BASE_RATIO}
                  />
                ))}
              </div>
            </div>
          ) : (
            <PageSkeleton />
          )}
        </div>
      </div>
      <footer className="shrink-0 pt-0.5 text-center text-[13px] tabular-nums text-muted-foreground">
        <span className="font-arabic">{toArabicNumber(pageNumber)}</span>
      </footer>
    </article>
  );
});

function PageSkeleton() {
  return (
    <div className="flex h-full w-full flex-col justify-center gap-[3.2%] py-[6%]" aria-hidden>
      {Array.from({ length: 15 }, (_, i) => (
        <div key={i} className="h-[2.2%] min-h-1.5 rounded-full bg-foreground/[0.06]" />
      ))}
    </div>
  );
}
