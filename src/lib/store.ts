"use client";

import { useSyncExternalStore } from "react";
import { dayKey } from "./dates";
import { TOTAL_PAGES } from "./quran";

export type Theme = "auto" | "velin" | "sepia" | "nuit";
/** mushaf: Arabic pages; pages: the same pages as text; lecture: continuous scroll. */
export type ReadMode = "mushaf" | "pages" | "lecture";
export type SpreadPref = "auto" | "single" | "double";
export type SpreadKind = "pages" | "traduction";
/** Where the app controls go: a bottom bar, or a strip on the right like iPhone Duo apps. */
export type ControlsPref = "auto" | "bottom" | "side";

export type Goal =
  { kind: "khatma"; days: number } | { kind: "daily"; pages: number } | { kind: "weekly"; pages: number };

export type Bookmark = { key: string; page: number; at: number };

export type State = {
  v: 1;
  settings: {
    theme: Theme;
    mode: ReadMode;
    /** Size of the verse text (all languages) in the text modes, 1 = normal. Named before it covered French too. */
    arabicScale: number;
    /** Size of the mushaf: 1 is the printed page; above, its lines wrap to fit the screen. */
    mushafScale: number;
    layers: { ar: boolean; tr: boolean; fr: boolean };
    spread: SpreadPref;
    spreadKind: SpreadKind;
    controls: ControlsPref;
    /** Recitation voice, an id from RECITERS. */
    reciter: string;
  };
  goal: Goal | null;
  /** Where the reader was last opened (any page, even one only looked at). */
  last: { page: number; key?: string; at: number } | null;
  /** Next page to read in the khatma: moves on only when that page is read. */
  cursor: number;
  /** First page of today's wird, fixed once the first page of the day is read. */
  wirdDay: { day: string; from: number } | null;
  /** Average seconds spent per page, for the time estimates. */
  pace: number;
  /** Daily reminder, when the phone is subscribed to notifications. */
  reminder: { time: string } | null;
  bookmarks: Bookmark[];
  /** Pages read per local day. */
  log: Record<string, number[]>;
  khatma: {
    start: string;
    /** Pages read in the current khatma. */
    read: number[];
    completed: { start: string; end: string }[];
  };
};

const KEY = "wird:v1";
/** Seconds per page before Wird knows the reader's own pace. */
export const DEFAULT_PACE = 120;

export const defaultState = (): State => ({
  v: 1,
  settings: {
    theme: "auto",
    mode: "mushaf",
    arabicScale: 1,
    mushafScale: 1,
    layers: { ar: true, tr: false, fr: true },
    spread: "auto",
    spreadKind: "pages",
    controls: "auto",
    reciter: "alafasy",
  },
  goal: null,
  last: null,
  cursor: 1,
  wirdDay: null,
  pace: DEFAULT_PACE,
  reminder: null,
  bookmarks: [],
  log: {},
  khatma: { start: dayKey(), read: [], completed: [] },
});

const SERVER_STATE = defaultState();
let state: State = SERVER_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function load(): State {
  if (loaded) return state;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>;
      const base = defaultState();
      state = {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...parsed.settings,
          layers: { ...base.settings.layers, ...parsed.settings?.layers },
        },
        khatma: { ...base.khatma, ...parsed.khatma },
      };
      // Saved before the khatma cursor existed: start from where reading stopped.
      if (typeof parsed.cursor !== "number") state.cursor = parsed.last?.page ?? firstUnread(state.khatma.read);
    } else {
      state = defaultState();
    }
  } catch {
    state = defaultState();
  }
  return state;
}

function firstUnread(read: number[]): number {
  const set = new Set(read);
  for (let p = 1; p <= TOTAL_PAGES; p++) if (!set.has(p)) return p;
  return 1;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable (private mode): keep working in memory.
  }
}

export function getState(): State {
  return typeof window === "undefined" ? SERVER_STATE : load();
}

export function setState(update: (s: State) => State) {
  state = update(getState());
  persist();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(getState()),
    () => select(SERVER_STATE),
  );
}

const noop = () => () => {};
/** False during SSR and hydration, true once the persisted state is readable. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

// ——— actions ———

export function updateSettings(patch: Partial<State["settings"]>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function setGoal(goal: Goal) {
  setState((s) => ({ ...s, goal }));
}

export function setLast(page: number, key?: string) {
  setState((s) => ({ ...s, last: { page, key, at: Date.now() } }));
}

export function toggleBookmark(key: string, page: number) {
  setState((s) => {
    const exists = s.bookmarks.some((b) => b.key === key);
    return {
      ...s,
      bookmarks: exists ? s.bookmarks.filter((b) => b.key !== key) : [{ key, page, at: Date.now() }, ...s.bookmarks],
    };
  });
}

export type PageResult = {
  firstToday: boolean;
  khatmaDone: boolean;
  newInKhatma: boolean;
  /** The page was the next one of the khatma, so the cursor moved on. */
  onCursor: boolean;
};

/**
 * Records a page as read today, after the reader turned past it.
 * Moves the khatma cursor on when that page was the next one to read, and
 * fixes where today's wird starts. Returns null when nothing changed.
 */
export function markPageRead(page: number): PageResult | null {
  const today = dayKey();
  const s = getState();
  const todayPages = s.log[today] ?? [];
  const alreadyToday = todayPages.includes(page);
  const inKhatma = s.khatma.read.includes(page);
  const onCursor = page === s.cursor;
  if (alreadyToday && inKhatma && !onCursor) return null;

  const read = inKhatma ? s.khatma.read : [...s.khatma.read, page].sort((a, b) => a - b);
  const khatmaDone = read.length >= TOTAL_PAGES;
  const nextCursor = khatmaDone ? 1 : onCursor ? (page % TOTAL_PAGES) + 1 : s.cursor;
  setState((prev) => ({
    ...prev,
    log: alreadyToday ? prev.log : { ...prev.log, [today]: [...todayPages, page] },
    wirdDay: prev.wirdDay?.day === today ? prev.wirdDay : { day: today, from: prev.cursor },
    cursor: nextCursor,
    khatma: khatmaDone
      ? {
          start: today,
          read: [],
          completed: [...prev.khatma.completed, { start: prev.khatma.start, end: today }],
        }
      : { ...prev.khatma, read },
  }));
  return { firstToday: !alreadyToday && todayPages.length === 0, khatmaDone, newInKhatma: !inKhatma, onCursor };
}

/** Continue the khatma from another page ("Reprendre ici"). */
export function setCursor(page: number) {
  setState((s) => ({ ...s, cursor: Math.min(Math.max(1, page), TOTAL_PAGES) }));
}

/** Learns the reader's pace from the time spent on a page (moving average). */
export function recordPace(secondsPerPage: number) {
  const sample = Math.min(Math.max(secondsPerPage, 20), 600);
  setState((s) => ({ ...s, pace: Math.round(s.pace * 0.8 + sample * 0.2) }));
}

export function setReminder(reminder: State["reminder"]) {
  setState((s) => ({ ...s, reminder }));
}

export function restartKhatma() {
  setState((s) => ({ ...s, cursor: 1, wirdDay: null, khatma: { ...s.khatma, start: dayKey(), read: [] } }));
}

export function exportData(): string {
  return JSON.stringify(getState(), null, 2);
}

export function importData(json: string) {
  const parsed = JSON.parse(json) as State;
  if (parsed?.v !== 1 || !parsed.settings || !parsed.khatma) throw new Error("Ce fichier ne vient pas de Wird.");
  setState(() => ({ ...defaultState(), ...parsed }));
}
