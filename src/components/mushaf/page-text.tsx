"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { VerseBlock } from "@/components/verse-block";
import { usePage } from "@/lib/hooks";
import { pageOfVerse, surah, TOTAL_PAGES } from "@/lib/quran";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * The verses of one mushaf page as text: French, phonetic and/or Arabic.
 * "full" is a page of its own (text page mode); "side" sits beside the Arabic
 * page or under it on a half-folded screen, and never repeats the Arabic.
 */
export function PageText({
  pageNumber,
  variant,
  selectedKey,
  onSelectVerse,
  onNextPage,
}: {
  pageNumber: number;
  variant: "full" | "side";
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
  onNextPage?: (page: number) => void;
}) {
  const { page } = usePage(pageNumber);
  const layers = useStore((s) => s.settings.layers);
  const arabicScale = useStore((s) => s.settings.arabicScale);
  const shown = variant === "side" ? { ar: false, tr: layers.tr, fr: layers.fr || !layers.tr } : layers;
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scroll = useScrollState(scroller, content);
  const next = pageNumber < TOTAL_PAGES ? pageNumber + 1 : null;

  const scrollOn = () => {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ top: el.clientHeight * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div dir="ltr" className="relative h-full min-h-0">
      <div
        ref={scroller}
        className="h-full overflow-y-auto overscroll-contain px-2"
        onClick={variant === "side" ? (e) => e.stopPropagation() : undefined}
      >
        {/* Short pages sit in the middle, like a mushaf page. */}
        <div ref={content} className="mx-auto flex min-h-full max-w-[38rem] flex-col justify-center py-3">
          {page?.verses.map((v) => (
            <div key={v.k}>
              {v.a === 1 && (
                <p className="px-3 pt-2 pb-1 font-serif text-[15px] text-gold">
                  {surah(v.s).tr}, {surah(v.s).fr}
                </p>
              )}
              {pageOfVerse(v.k) !== pageNumber && v.k === page.verses[0].k ? (
                <p className="px-3 pt-1 text-[13px] text-muted-foreground">Suite du verset {v.a}</p>
              ) : null}
              <VerseBlock
                verse={v}
                layers={shown}
                arabicScale={arabicScale}
                compact
                selected={selectedKey === v.k}
                onSelect={onSelectVerse}
              />
            </div>
          ))}
          {page && scroll.overflows && (
            <PageEnd page={pageNumber} next={onNextPage && next ? () => onNextPage(next) : undefined} />
          )}
        </div>
      </div>

      {/* Fades tell that the text goes on above or below the fold. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-6 bg-linear-to-b from-background to-transparent transition-opacity duration-300",
          scroll.above ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-background via-background/80 to-transparent transition-opacity duration-300",
          scroll.versesBelow > 0 ? "opacity-100" : "opacity-0",
        )}
      />
      {scroll.versesBelow > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            scrollOn();
          }}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-background/95 py-1.5 pr-3.5 pl-3 text-[13px] font-medium text-foreground shadow-[0_6px_20px_-10px_rgb(0_0_0/0.4)] backdrop-blur-sm"
        >
          <ChevronDown className="size-4 text-gold motion-safe:animate-[nudge_1.4s_ease-in-out_2]" />
          {scroll.versesBelow === 1 ? "Encore 1 verset" : `Encore ${scroll.versesBelow} versets`}
        </button>
      )}
    </div>
  );
}

function PageEnd({ page, next }: { page: number; next?: () => void }) {
  return (
    <div className="mt-4 mb-2 flex flex-col items-center gap-3 px-3 text-center">
      <span aria-hidden className="h-px w-16 bg-line" />
      <p className="text-[13px] text-muted-foreground">Fin de la page {page}</p>
      {next && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            next();
          }}
          className="rounded-full bg-secondary px-4 py-2 text-[14px] font-medium hover:bg-secondary/80"
        >
          Page {page + 1}
        </button>
      )}
    </div>
  );
}

/** How much of the page is hidden above and below the visible part of the scroller. */
function useScrollState(scroller: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>) {
  const [state, setState] = useState({ overflows: false, above: false, versesBelow: 0 });

  useEffect(() => {
    const el = scroller.current;
    const inner = content.current;
    if (!el || !inner) return;
    const measure = () => {
      const overflows = el.scrollHeight > el.clientHeight + 4;
      const bottom = el.getBoundingClientRect().bottom;
      // A verse counts as unread while its last line is under the fold.
      let versesBelow = 0;
      if (overflows) {
        for (const v of el.querySelectorAll<HTMLElement>("[data-k]")) {
          if (v.getBoundingClientRect().bottom > bottom + 4) versesBelow++;
        }
      }
      const above = el.scrollTop > 8;
      setState((s) =>
        s.overflows === overflows && s.above === above && s.versesBelow === versesBelow
          ? s
          : { overflows, above, versesBelow },
      );
    };

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(el);
    resize.observe(inner);
    el.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      el.removeEventListener("scroll", schedule);
    };
  }, [scroller, content]);

  return state;
}
