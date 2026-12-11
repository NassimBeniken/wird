"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { MushafPage } from "./mushaf-page";
import { PageText } from "./page-text";
import { Zoomable } from "./zoomable";
import { usePage, type Segments } from "@/lib/hooks";
import { prefetchPages, TOTAL_PAGES } from "@/lib/quran";
import type { SpreadKind } from "@/lib/store";

export type PagerHandle = { goTo: (page: number, smooth?: boolean) => void };

type Props = {
  page: number;
  spread: boolean;
  spreadKind: SpreadKind;
  /** Text pages (French, phonetic…) instead of the Arabic mushaf. */
  text: boolean;
  segments: Segments;
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
  /** Pages currently on screen, right to left. */
  onVisible: (pages: number[]) => void;
  onBackgroundTap: () => void;
};

type Layout = {
  slots: number;
  pagesOf: (slot: number) => number[];
  slotOf: (page: number) => number;
};

function layoutFor(spread: boolean, kind: SpreadKind): Layout {
  if (spread && kind === "pages") {
    // An open mushaf: odd page on the right, even page on the left.
    return {
      slots: TOTAL_PAGES / 2,
      pagesOf: (i) => [2 * i + 1, 2 * i + 2],
      slotOf: (p) => Math.floor((p - 1) / 2),
    };
  }
  return { slots: TOTAL_PAGES, pagesOf: (i) => [i + 1], slotOf: (p) => p - 1 };
}

export const MushafPager = forwardRef<PagerHandle, Props>(function MushafPager(
  { page, spread, spreadKind, text, segments, selectedKey, onSelectVerse, onVisible, onBackgroundTap },
  ref,
) {
  const scroller = useRef<HTMLDivElement>(null);
  const layout = layoutFor(spread, spreadKind);
  const [current, setCurrent] = useState(() => layout.slotOf(page));
  const layoutKey = `${spread}-${spreadKind}-${text}`;
  const visibleRef = useRef(onVisible);
  useEffect(() => {
    visibleRef.current = onVisible;
  });

  // Scroll the pager itself. scrollIntoView would also pan the whole page on
  // iOS Safari, which leaves fixed elements (the bottom bar) misplaced afterwards.
  // In a right-to-left scroller, scrollLeft goes from 0 to negative values.
  const scrollToSlot = useCallback((slot: number, smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: -slot * el.clientWidth, behavior: smooth ? "smooth" : "instant" });
  }, []);

  // Jump to the requested page on mount and whenever the layout changes.
  const pageRef = useRef(page);
  useLayoutEffect(() => {
    pageRef.current = page;
  });
  useLayoutEffect(() => {
    const slot = layoutFor(spread, spreadKind).slotOf(pageRef.current);
    setCurrent(slot);
    scrollToSlot(slot, false);
  }, [layoutKey, spread, spreadKind, scrollToSlot]);

  useImperativeHandle(
    ref,
    () => ({
      goTo: (p, smooth = true) => {
        const slot = layoutFor(spread, spreadKind).slotOf(Math.min(Math.max(p, 1), TOTAL_PAGES));
        scrollToSlot(slot, smooth);
      },
    }),
    [spread, spreadKind, scrollToSlot],
  );

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const slot = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
        setCurrent((c) => (c === slot ? c : slot));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const pages = layout.pagesOf(current);
    visibleRef.current(pages);
    prefetchPages([pages[0] - 2, pages[0] - 1, ...pages.map((p) => p + 1), pages.at(-1)! + 2]);
    // layout is derived from layoutKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, layoutKey]);

  // Keyboard: in a right-to-left book, ← goes forward.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowLeft") scrollToSlot(Math.min(current + 1, layout.slots - 1), true);
      if (e.key === "ArrowRight") scrollToSlot(Math.max(current - 1, 0), true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, layout.slots, scrollToSlot]);

  const hinge = segments.kind === "side-by-side" ? segments.hinge : 0;

  return (
    <div
      ref={scroller}
      dir="rtl"
      className="pager h-full w-full"
      onClick={onBackgroundTap}
      aria-roledescription="mushaf"
    >
      {Array.from({ length: layout.slots }, (_, i) => (
        <div key={`${layoutKey}-${i}`} className="pager-slot" dir="rtl">
          {Math.abs(i - current) <= 1 ? (
            <Slot
              pages={layout.pagesOf(i)}
              text={text}
              translation={!text && spread && spreadKind === "traduction"}
              onNextPage={(p) => scrollToSlot(layout.slotOf(p), true)}
              current={current}
              hinge={hinge}
              selectedKey={selectedKey}
              onSelectVerse={onSelectVerse}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
});

function Slot({
  pages,
  text,
  translation,
  onNextPage,
  current,
  hinge,
  selectedKey,
  onSelectVerse,
}: {
  pages: number[];
  text: boolean;
  translation: boolean;
  onNextPage: (page: number) => void;
  /** Slot on screen: zoom goes back to the whole page when it changes. */
  current: number;
  hinge: number;
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
}) {
  if (text) {
    // Same pages as the mushaf, so progress and position carry over between the two.
    return (
      <div
        className="grid h-full grid-rows-1"
        style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))`, columnGap: hinge }}
      >
        {pages.map((p) => (
          <PageText
            key={p}
            pageNumber={p}
            variant="full"
            selectedKey={selectedKey}
            onSelectVerse={onSelectVerse}
            onNextPage={onNextPage}
          />
        ))}
      </div>
    );
  }
  if (translation) {
    return (
      <div className="grid h-full grid-cols-2" style={{ columnGap: hinge }}>
        <Zoomable resetKey={current}>
          <LoadedPage n={pages[0]} selectedKey={selectedKey} onSelectVerse={onSelectVerse} />
        </Zoomable>
        <div dir="ltr" className="h-full min-h-0 border-r border-line/70">
          <PageText
            pageNumber={pages[0]}
            variant="side"
            selectedKey={selectedKey}
            onSelectVerse={onSelectVerse}
            onNextPage={onNextPage}
          />
        </div>
      </div>
    );
  }
  if (pages.length === 2) {
    return (
      <Zoomable resetKey={current}>
        <div className="relative grid h-full grid-cols-2" style={{ columnGap: hinge }}>
          <LoadedPage n={pages[0]} selectedKey={selectedKey} onSelectVerse={onSelectVerse} />
          <LoadedPage n={pages[1]} selectedKey={selectedKey} onSelectVerse={onSelectVerse} />
          {hinge === 0 && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-4 left-1/2 w-8 -translate-x-1/2 bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--foreground)_7%,transparent),transparent)]"
            />
          )}
        </div>
      </Zoomable>
    );
  }
  return (
    <Zoomable resetKey={current}>
      <div className="mx-auto h-full max-w-[min(100%,calc(100dvh*0.72))]">
        <LoadedPage n={pages[0]} selectedKey={selectedKey} onSelectVerse={onSelectVerse} />
      </div>
    </Zoomable>
  );
}

function LoadedPage({
  n,
  selectedKey,
  onSelectVerse,
}: {
  n: number;
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
}) {
  const { page } = usePage(n);
  return <MushafPage pageNumber={n} page={page} selectedKey={selectedKey} onSelectVerse={onSelectVerse} />;
}
