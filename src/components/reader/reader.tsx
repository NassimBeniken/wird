"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MUSHAF_FLOW_FROM, usePinchSize } from "@/lib/pinch";
import { BookOpenText, ChevronLeft, FileText, Headphones, Rows3, Type } from "lucide-react";
import { KhatmaDialog } from "@/components/khatma-dialog";
import { MushafPager, type PagerHandle } from "@/components/mushaf/mushaf-pager";
import { PageText } from "@/components/mushaf/page-text";
import { ReadingView } from "@/components/reading/reading-view";
import { Slider } from "@/components/ui/slider";
import { DisplaySheet } from "./display-sheet";
import { VerseSheet } from "./verse-sheet";
import { useSegments, useViewport, wantsSpread } from "@/lib/hooks";
import { todayWird } from "@/lib/progress";
import { juzOfPage, pageIfLoaded, pageOfVerse, parseVerseQuery, surahOfPage, TOTAL_PAGES } from "@/lib/quran";
import { useRail } from "@/lib/rail";
import { getState, setLast, updateSettings, useHydrated, useStore, type ReadMode } from "@/lib/store";
import { usePageTurns } from "@/lib/use-reading-tracker";
import { WirdDoneDialog } from "@/components/wird-done-dialog";
import { MiniPlayer } from "./mini-player";
import { pause, play, resume, stop, usePlayer } from "@/lib/audio";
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
  // Pinching changes the size of the text or of the mushaf, and its lines wrap again (lib/pinch.ts).
  const root = useRef<HTMLDivElement>(null);
  usePinchSize(root, { ts: settings.arabicScale, ms: settings.mushafScale }, (kind, value) =>
    updateSettings(kind === "ts" ? { arabicScale: value } : { mushafScale: value }),
  );
  const sizes = {
    style: { "--ts": settings.arabicScale, "--ms": settings.mushafScale } as CSSProperties,
    "data-mushaf-flow": settings.mushafScale >= MUSHAF_FLOW_FROM ? "" : undefined,
  };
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
  const [wirdOpen, setWirdOpen] = useState(false);
  const onKhatmaDone = useCallback(() => setKhatmaOpen(true), []);
  const onWirdDone = useCallback(() => setWirdOpen(true), []);
  usePageTurns(visible, { onKhatmaDone, onWirdDone });

  // Where the reader was: reopening the reader without a page lands here.
  // "Reprendre" on the home screen follows the khatma cursor instead.
  useEffect(() => {
    setLast(position.page, position.key ?? undefined);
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

  // Recitation: the verse being recited is highlighted and the page follows it.
  const player = usePlayer();
  const recited = player.key && !player.basmala ? player.key : null;
  const highlighted = selected ?? recited;
  const listening = player.key !== null;
  useEffect(() => () => stop(), []);
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  });
  useEffect(() => {
    if (!player.key) return;
    const page = pageOfVerse(player.key);
    if (mode !== "lecture" && !visibleRef.current.includes(page)) pager.current?.goTo(page);
    // Then scroll the text so the verse being recited stays in view. After a
    // page turn the verse is still sliding in: retry until it is on screen.
    return followVerse(player.key);
  }, [player.key, mode]);

  const toggleAudio = () => {
    if (player.key) return player.playing ? pause() : resume();
    const from = selected ?? pageIfLoaded(visible[0])?.first;
    if (from) play(from, settings.reciter);
  };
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

  const audioButton = (
    <button
      type="button"
      onClick={toggleAudio}
      className={cn(
        "flex size-11 items-center justify-center rounded-full hover:text-foreground",
        listening ? "text-lapis" : "text-muted-foreground",
      )}
      aria-label={player.playing ? "Mettre la récitation en pause" : "Écouter la récitation"}
      aria-pressed={player.playing}
    >
      <Headphones className="size-5" />
    </button>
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
        {audioButton}
        {displayButton}
      </div>
    </header>
  );

  const sheets = (
    <>
      <DisplaySheet open={displayOpen} onOpenChange={setDisplayOpen} />
      <VerseSheet verseKey={selected} onClose={() => setSelected(null)} />
      <KhatmaDialog open={khatmaOpen} onOpenChange={setKhatmaOpen} />
      <WirdDoneDialog open={wirdOpen} onOpenChange={setWirdOpen} />
    </>
  );

  if (rail) {
    // iPhone Duo layout: content on the left, every control in a strip on the right,
    // tools at the top and today's count at the bottom, within thumb reach.
    return (
      <div ref={root} {...sizes} className="reader-root fixed inset-0 flex bg-background">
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
            <>
              <div ref={readingScroller} data-pinch="ts" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <ReadingView
                  scroller={readingScroller}
                  startPage={position.page}
                  startKey={position.key}
                  layers={settings.layers}
                  selectedKey={highlighted}
                  onSelectVerse={setSelected}
                  onPosition={onReadingPosition}
                />
              </div>
              {listening && (
                <div className="safe-bottom shrink-0 px-3 pt-2">
                  <MiniPlayer />
                </div>
              )}
            </>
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
                  selectedKey={highlighted}
                  onSelectVerse={setSelected}
                  onVisible={onVisible}
                  onBackgroundTap={() => {}}
                />
              </div>
              {listening && (
                <div className="shrink-0 px-3 pb-1">
                  <MiniPlayer />
                </div>
              )}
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
            {audioButton}
            {displayButton}
          </div>
          <WirdCounter pages={visible} compact />
        </nav>
        {sheets}
      </div>
    );
  }

  if (mode === "lecture") {
    return (
      // Same as the tab pages: an inner scroller, never the window (see AppShell).
      <div ref={root} {...sizes} className="reader-root fixed inset-0 flex flex-col bg-background">
        {topBar}
        <div ref={readingScroller} data-pinch="ts" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ReadingView
            scroller={readingScroller}
            startPage={position.page}
            startKey={position.key}
            layers={settings.layers}
            selectedKey={highlighted}
            onSelectVerse={setSelected}
            onPosition={onReadingPosition}
          />
        </div>
        <FloatingCounter pages={visible} player={listening} />
        {sheets}
      </div>
    );
  }

  return (
    <div ref={root} {...sizes} className="reader-root fixed inset-0 flex flex-col overflow-hidden bg-background">
      {topBar}
      <div
        className={cn(
          "min-h-0 flex-1 pt-[calc(env(safe-area-inset-top)+3.5rem)] transition-[padding] duration-200 data-[immersive]:pt-[calc(env(safe-area-inset-top)+0.25rem)]",
          listening
            ? "pb-[calc(env(safe-area-inset-bottom)+7.25rem)]"
            : "pb-[calc(env(safe-area-inset-bottom)+3.75rem)] data-[immersive]:pb-[env(safe-area-inset-bottom)]",
        )}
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
          selectedKey={highlighted}
          onSelectVerse={setSelected}
          onVisible={onVisible}
          onBackgroundTap={() => setChrome((c) => !c)}
        />
      </div>
      {stacked && <FloatingCounter pages={visible} />}
      {stacked && (
        <div className="min-h-0 flex-1 border-t border-line" style={{ marginTop: segments.hinge }}>
          <PageText
            pageNumber={visible[0]}
            variant="side"
            selectedKey={highlighted}
            onSelectVerse={setSelected}
            onNextPage={(p) => pager.current?.goTo(p)}
          />
        </div>
      )}
      {!stacked && (
        <footer
          className={cn(
            "safe-bottom absolute inset-x-0 bottom-0 z-30 bg-background/92 backdrop-blur-md transition-[opacity,transform] duration-200",
            !chrome && !listening && "pointer-events-none translate-y-2 opacity-0",
          )}
        >
          {listening && (
            <div className="mx-auto max-w-md px-3 pt-2">
              <MiniPlayer />
            </div>
          )}
          <div className="mx-auto flex h-15 max-w-3xl items-center gap-4 px-5">
            <PageScrubber page={visible[0]} onCommit={(p) => pager.current?.goTo(p, false)} />
            <WirdCounter pages={visible} />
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
 * Today's wird: one dot per page, filled as pages are turned. The dot of the
 * page on screen is ringed; on the last page of the wird the counter says so,
 * since that page counts once it is turned.
 */
function WirdCounter({ pages, compact }: { pages: number[]; compact?: boolean }) {
  const wird = todayWird(useStore((st) => st));
  const onLast = !wird.done && wird.readToday === wird.target - 1 && pages.includes(wird.to);
  const dots = wird.target <= 10;
  const label = wird.done
    ? `Wird du jour accompli, ${wird.readToday} pages`
    : `${wird.readToday} pages lues sur ${wird.target}${onLast ? ", dernière page du wird" : ""}`;
  return (
    <Link
      href="/progres"
      aria-label={label}
      className={cn(
        "flex shrink-0 items-center tabular-nums transition-colors",
        compact
          ? "flex-col gap-1.5 rounded-2xl px-2 py-2.5 text-[12px]"
          : "h-9 gap-2.5 rounded-full pr-3.5 pl-3 text-[13px]",
        wird.done ? "bg-gold-soft text-foreground" : "bg-secondary text-muted-foreground",
      )}
    >
      {dots ? (
        <span className={cn("flex items-center gap-1", compact && "flex-col")} aria-hidden>
          {Array.from({ length: wird.target }, (_, i) => (
            <span
              key={i}
              className={cn(
                "size-[7px] rounded-full transition-colors duration-300",
                i < wird.readToday ? "bg-gold" : "bg-line",
                i === wird.readToday && !wird.done && "bg-transparent ring-[1.5px] ring-gold",
              )}
            />
          ))}
        </span>
      ) : (
        <span
          className={cn("overflow-hidden rounded-full bg-line", compact ? "h-10 w-[5px]" : "h-[5px] w-12")}
          aria-hidden
        >
          <span
            className="block rounded-full bg-gold transition-[width,height] duration-500"
            style={
              compact
                ? { height: `${Math.min(1, wird.readToday / wird.target) * 100}%`, width: "100%" }
                : { width: `${Math.min(1, wird.readToday / wird.target) * 100}%`, height: "100%" }
            }
          />
        </span>
      )}
      <span key={`${wird.readToday}-${onLast}`} className="animate-in fade-in duration-300">
        {wird.done
          ? compact
            ? "✓"
            : "Accompli"
          : onLast
            ? compact
              ? "fin"
              : "Dernière page"
            : `${wird.readToday}/${wird.target}`}
      </span>
    </Link>
  );
}

function FloatingCounter({ pages, player }: { pages: number[]; player?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      {player && (
        <div className="pointer-events-auto w-full max-w-md">
          <MiniPlayer />
        </div>
      )}
      <div className="pointer-events-auto rounded-full shadow-[0_6px_24px_-12px_rgb(0_0_0/0.35)]">
        <WirdCounter pages={pages} />
      </div>
    </div>
  );
}

/**
 * Keeps a verse of the text views (pages en texte, lecture continue, the
 * translation beside the mushaf) in view: scrolls its scroller so the verse
 * sits near the top when it is hidden or low on the screen.
 * Returns a cleanup that cancels pending retries.
 */
function followVerse(key: string): () => void {
  const [s, a] = key.split(":");
  let tries = 0;
  let timer = 0;
  const attempt = () => {
    const el = [...document.querySelectorAll<HTMLElement>(`[id="v-${s}-${a}"]`)].find((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.left >= -2 && r.right <= window.innerWidth + 2;
    });
    if (!el) {
      if (++tries < 12) timer = window.setTimeout(attempt, 150);
      return;
    }
    const box = scrollParent(el);
    if (!box) return;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    // Leave room at the bottom for the player, the counter and the "Encore" button.
    const comfortable = r.top >= b.top + 4 && r.bottom <= b.bottom - Math.min(140, b.height * 0.25);
    if (comfortable) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const offset = r.height > b.height * 0.6 ? 12 : b.height * 0.12;
    box.scrollTo({ top: box.scrollTop + r.top - b.top - offset, behavior: reduce ? "auto" : "smooth" });
  };
  timer = window.setTimeout(attempt, 60);
  return () => window.clearTimeout(timer);
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}
