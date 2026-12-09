"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpenText, ChevronLeft, FileText, Rows3, Type } from "lucide-react";
import { KhatmaDialog } from "@/components/khatma-dialog";
import { MushafPager, type PagerHandle } from "@/components/mushaf/mushaf-pager";
import { PageText } from "@/components/mushaf/page-text";
import { ReadingView } from "@/components/reading/reading-view";
import { Slider } from "@/components/ui/slider";
import { DisplaySheet } from "./display-sheet";
import { VerseSheet } from "./verse-sheet";
import { useSegments, useViewport, wantsSpread } from "@/lib/hooks";
import { todayPlan } from "@/lib/progress";
import { juzOfPage, pageOfVerse, parseVerseQuery, surahOfPage, TOTAL_PAGES } from "@/lib/quran";
import { secondsOnPage } from "@/lib/progress";
import { useRail } from "@/lib/rail";
import { getState, setLast, updateSettings, useHydrated, useStore, type ReadMode } from "@/lib/store";
import { useReadingTracker } from "@/lib/use-reading-tracker";
import { cn } from "@/lib/utils";

export function Reader() {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-dvh" />;
  return <ReaderInner />;
}

function initialPosition(params: URLSearchParams): { page: number; key: string | null } {
  const key = parseVerseQuery(params.get("v") ?? "");
  if (key) return { page: pageOfVerse(key), key };
  const p = Number(params.get("p"));
  if (p >= 1 && p <= TOTAL_PAGES) return { page: Math.round(p), key: null };
  const last = getState().last;
  return { page: last?.page ?? 1, key: last?.key ?? null };
}

function ReaderInner() {
  const params = useSearchParams();
  const [start] = useState(() => initialPosition(params));
  const settings = useStore((s) => s.settings);
  const urlMode = params.get("m");
  const [mode, setMode] = useState<ReadMode>(
    urlMode === "lecture" || urlMode === "mushaf" || urlMode === "pages" ? urlMode : settings.mode,
  );
  const [visible, setVisible] = useState<number[]>([start.page]);
  const [position, setPosition] = useState<{ page: number; key: string | null }>(start);
  const [selected, setSelected] = useState<string | null>(null);
  const [chrome, setChrome] = useState(true);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [khatmaOpen, setKhatmaOpen] = useState(false);
  const pager = useRef<PagerHandle>(null);
  const readingScroller = useRef<HTMLDivElement>(null);
  const vp = useViewport();
  const segments = useSegments();
  // Text pages are read one at a time, unless a hinge splits the screen in two.
  const spread = mode === "pages" ? segments.kind === "side-by-side" : wantsSpread(settings.spread, vp, segments);
  const onKhatmaDone = useCallback(() => setKhatmaOpen(true), []);

  // "Reprendre la lecture" goes back to the last page really read: one that stayed
  // on screen as long as it takes to count as read. Flipping through pages or
  // checking a verse elsewhere does not lose the place.
  const positionRef = useRef(position);
  const settledPage = useRef<number | null>(null);
  useEffect(() => {
    positionRef.current = position;
  });
  const settleSeconds = secondsOnPage(settings.pageTimer);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = positionRef.current;
      settledPage.current = p.page;
      setLast(p.page, p.key ?? undefined);
    }, settleSeconds * 1000);
    return () => window.clearTimeout(id);
  }, [position.page, settleSeconds]);
  // Within a page already settled, follow the verse (continuous reading).
  useEffect(() => {
    if (settledPage.current === position.page) setLast(position.page, position.key ?? undefined);
  }, [position.page, position.key]);

  // Keep the URL shareable.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("v");
    url.searchParams.set("p", String(position.page));
    url.searchParams.set("m", mode);
    window.history.replaceState(window.history.state, "", url);
  }, [position.page, position.key, mode]);

  const onVisible = useCallback((pages: number[]) => {
    setVisible(pages);
    setPosition({ page: pages[0], key: null });
  }, []);

  const onReadingPosition = useCallback((page: number, key: string) => {
    setVisible((v) => (v.length === 1 && v[0] === page ? v : [page]));
    setPosition((p) => (p.page === page && p.key === key ? p : { page, key }));
  }, []);

  const switchMode = (m: ReadMode) => {
    setSelected(null);
    setMode(m);
    updateSettings({ mode: m });
  };

  const s = surahOfPage(position.page);
  const juz = juzOfPage(position.page);
  const stacked = mode === "mushaf" && segments.kind === "stacked";
  const rail = useRail() && !stacked;

  const modeSwitch = (
    <div
      className={cn("flex rounded-full bg-secondary p-0.5", rail && "flex-col")}
      role="radiogroup"
      aria-label="Mode de lecture"
    >
      <ModeButton active={mode === "mushaf"} onClick={() => switchMode("mushaf")} label="Mushaf" tall={rail}>
        <BookOpenText className="size-[18px]" />
      </ModeButton>
      <ModeButton active={mode === "pages"} onClick={() => switchMode("pages")} label="Pages en texte" tall={rail}>
        <FileText className="size-[18px]" />
      </ModeButton>
      <ModeButton
        active={mode === "lecture"}
        onClick={() => switchMode("lecture")}
        label="Lecture continue"
        tall={rail}
      >
        <Rows3 className="size-[18px]" />
      </ModeButton>
    </div>
  );

  const backLink = (
    <Link
      href="/"
      className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
      aria-label="Retour à l’accueil"
    >
      <ChevronLeft className="size-6" />
    </Link>
  );

  const displayButton = (
    <button
      type="button"
      onClick={() => setDisplayOpen(true)}
      className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
      aria-label="Réglages d’affichage"
    >
      <Type className="size-5" />
    </button>
  );

  const topBar = (
    <header
      className={cn(
        "safe-top z-30 bg-background/92 backdrop-blur-md transition-[opacity,transform] duration-200",
        mode !== "lecture" ? "absolute inset-x-0 top-0" : "relative shrink-0 border-b border-line/70",
        mode !== "lecture" && !chrome && "pointer-events-none -translate-y-2 opacity-0",
      )}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-2">
        {backLink}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-serif text-[17px]">{s.tr}</p>
          <p className="text-[13px] tabular-nums text-muted-foreground">
            Page {visible.length > 1 ? `${visible[0]}-${visible[1]}` : position.page}, juz {juz}
          </p>
        </div>
        {modeSwitch}
        {displayButton}
      </div>
    </header>
  );

  const sheets = (
    <>
      <DisplaySheet open={displayOpen} onOpenChange={setDisplayOpen} />
      <VerseSheet verseKey={selected} onClose={() => setSelected(null)} />
      <KhatmaDialog open={khatmaOpen} onOpenChange={setKhatmaOpen} />
    </>
  );

  if (rail) {
    // iPhone Duo layout: content on the left, every control in a strip on the right,
    // tools at the top and today's count at the bottom, within thumb reach.
    return (
      <div className="fixed inset-0 flex bg-background">
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="safe-top shrink-0 px-5">
            <div className="flex h-11 items-baseline gap-3 pt-3">
              <p className="truncate font-serif text-[17px]">{s.tr}</p>
              <p className="shrink-0 text-[13px] tabular-nums text-muted-foreground">
                Page {visible.length > 1 ? `${visible[0]}-${visible[1]}` : position.page}, juz {juz}
              </p>
            </div>
          </header>
          {mode === "lecture" ? (
            <div ref={readingScroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <ReadingView
                scroller={readingScroller}
                startPage={position.page}
                startKey={position.key}
                layers={settings.layers}
                arabicScale={settings.arabicScale}
                selectedKey={selected}
                onSelectVerse={setSelected}
                onPosition={onReadingPosition}
              />
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 pt-1">
                <MushafPager
                  ref={pager}
                  page={position.page}
                  spread={spread}
                  spreadKind={mode === "pages" ? "pages" : settings.spreadKind}
                  text={mode === "pages"}
                  segments={segments}
                  selectedKey={selected}
                  onSelectVerse={setSelected}
                  onVisible={onVisible}
                  onBackgroundTap={() => {}}
                />
              </div>
              <div className="safe-bottom shrink-0 px-4">
                <div className="flex h-12 items-center">
                  <PageScrubber page={visible[0]} onCommit={(p) => pager.current?.goTo(p, false)} />
                </div>
              </div>
            </>
          )}
        </div>
        <nav
          aria-label="Commandes de lecture"
          className="flex w-(--rail-w) shrink-0 flex-col items-center justify-between border-l border-line/70 pt-[calc(env(safe-area-inset-top)+0.5rem)] pr-(--rail-pr) pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
        >
          <div className="flex flex-col items-center gap-3">
            {backLink}
            {modeSwitch}
            {displayButton}
          </div>
          <ReadingCounter pages={visible} onKhatmaDone={onKhatmaDone} compact />
        </nav>
        {sheets}
      </div>
    );
  }

  if (mode === "lecture") {
    return (
      // Same as the tab pages: an inner scroller, never the window (see AppShell).
      <div className="fixed inset-0 flex flex-col bg-background">
        {topBar}
        <div ref={readingScroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ReadingView
            scroller={readingScroller}
            startPage={position.page}
            startKey={position.key}
            layers={settings.layers}
            arabicScale={settings.arabicScale}
            selectedKey={selected}
            onSelectVerse={setSelected}
            onPosition={onReadingPosition}
          />
        </div>
        <FloatingCounter pages={visible} onKhatmaDone={onKhatmaDone} />
        {sheets}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-background">
      {topBar}
      <div
        className="min-h-0 flex-1 pt-[calc(env(safe-area-inset-top)+3.5rem)] pb-[calc(env(safe-area-inset-bottom)+3.75rem)] transition-[padding] duration-200 data-[immersive]:pt-[calc(env(safe-area-inset-top)+0.25rem)] data-[immersive]:pb-[env(safe-area-inset-bottom)]"
        data-immersive={!chrome || undefined}
        style={stacked ? { flex: "none", height: segments.top } : undefined}
      >
        <MushafPager
          ref={pager}
          page={position.page}
          spread={spread}
          spreadKind={mode === "pages" ? "pages" : settings.spreadKind}
          text={mode === "pages"}
          segments={segments}
          selectedKey={selected}
          onSelectVerse={setSelected}
          onVisible={onVisible}
          onBackgroundTap={() => setChrome((c) => !c)}
        />
      </div>
      {stacked && <FloatingCounter pages={visible} onKhatmaDone={onKhatmaDone} />}
      {stacked && (
        <div className="min-h-0 flex-1 border-t border-line" style={{ marginTop: segments.hinge }}>
          <PageText
            pageNumber={visible[0]}
            variant="side"
            selectedKey={selected}
            onSelectVerse={setSelected}
            onNextPage={(p) => pager.current?.goTo(p)}
          />
        </div>
      )}
      {!stacked && (
        <footer
          className={cn(
            "safe-bottom absolute inset-x-0 bottom-0 z-30 bg-background/92 backdrop-blur-md transition-[opacity,transform] duration-200",
            !chrome && "pointer-events-none translate-y-2 opacity-0",
          )}
        >
          <div className="mx-auto flex h-15 max-w-3xl items-center gap-4 px-5">
            <PageScrubber page={visible[0]} onCommit={(p) => pager.current?.goTo(p, false)} />
            <ReadingCounter pages={visible} onKhatmaDone={onKhatmaDone} />
          </div>
        </footer>
      )}
      {sheets}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  label,
  tall,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  tall?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex items-center justify-center rounded-full transition-colors",
        tall ? "h-11 w-10" : "h-9 w-11",
        active ? "bg-surface text-lapis shadow-[0_0_0_1px_var(--line)]" : "text-muted-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Page slider, right to left like the book. */
function PageScrubber({ page, onCommit }: { page: number; onCommit: (p: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? page;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3" dir="rtl">
      <Slider
        min={1}
        max={TOTAL_PAGES}
        step={1}
        value={[shown]}
        onValueChange={(v) => setDrag(Array.isArray(v) ? v[0] : v)}
        onValueCommitted={(v) => {
          const p = Array.isArray(v) ? v[0] : v;
          setDrag(null);
          onCommit(p);
        }}
        aria-label="Aller à la page"
        className="flex-1 py-3"
      />
      <span className="w-20 shrink-0 text-left text-[13px] tabular-nums text-muted-foreground" dir="ltr">
        {drag != null ? `${surahOfPage(drag).tr.slice(0, 10)} ${drag}` : `p. ${page}`}
      </span>
    </div>
  );
}

/**
 * Today's page count. The ring shows today's goal, or, with the page timer
 * setting on, fills up while the page on screen is being counted.
 */
function ReadingCounter({
  pages,
  onKhatmaDone,
  compact,
}: {
  pages: number[];
  onKhatmaDone: () => void;
  /** Stacked ring and count, for the side strip. */
  compact?: boolean;
}) {
  const pageTimer = useStore((st) => st.settings.pageTimer);
  const pageProgress = useReadingTracker(pages, secondsOnPage(pageTimer), onKhatmaDone);
  const plan = todayPlan(useStore((st) => st));
  const done = plan.readToday >= plan.target && plan.target > 0;
  const goalProgress = plan.target > 0 ? Math.min(1, plan.readToday / plan.target) : 0;
  const progress = pageTimer ? pageProgress : goalProgress;
  const r = 6;
  const c = 2 * Math.PI * r;
  return (
    <Link
      href="/progres"
      className={cn(
        "flex shrink-0 items-center tabular-nums",
        compact
          ? "flex-col gap-1 rounded-2xl px-2 py-2.5 text-[12px]"
          : "gap-2 rounded-full py-1.5 pr-3 pl-2 text-[13px]",
        done ? "bg-gold-soft text-foreground" : "bg-secondary text-muted-foreground",
      )}
      aria-label={`${plan.readToday} pages lues aujourd’hui sur ${plan.target}`}
    >
      <svg viewBox="0 0 16 16" className={cn("-rotate-90", compact ? "size-6" : "size-4")} aria-hidden>
        <circle cx="8" cy="8" r={r} fill="none" stroke="var(--line)" strokeWidth="2" />
        <circle
          cx="8"
          cy="8"
          r={r}
          fill="none"
          stroke="var(--gold)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          className={cn(
            "transition-[stroke-dashoffset] motion-reduce:transition-none",
            pageTimer ? "duration-1000 ease-linear" : "duration-500 ease-out",
          )}
        />
      </svg>
      <span key={plan.readToday} className="animate-in zoom-in-90 fade-in duration-300">
        {plan.readToday}/{plan.target}
        {compact ? null : " pages"}
      </span>
    </Link>
  );
}

function FloatingCounter(props: { pages: number[]; onKhatmaDone: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      <div className="pointer-events-auto rounded-full shadow-[0_6px_24px_-12px_rgb(0_0_0/0.35)]">
        <ReadingCounter {...props} />
      </div>
    </div>
  );
}
