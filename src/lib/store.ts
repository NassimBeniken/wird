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
    /** Arabic size multiplier in reading mode. */
    arabicScale: number;
    layers: { ar: boolean; tr: boolean; fr: boolean };
    spread: SpreadPref;
    spreadKind: SpreadKind;
    controls: ControlsPref;
    /** Show a ring filling up while each page is being counted (15 s instead of a silent 5 s). */
    pageTimer: boolean;
  };
  goal: Goal | null;
  last: { page: number; key?: string; at: number } | null;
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

export const defaultState = (): State => ({
  v: 1,
  settings: {
    theme: "auto",
    mode: "mushaf",
    arabicScale: 1,
    layers: { ar: true, tr: false, fr: true },
    spread: "auto",
    spreadKind: "pages",
    controls: "auto",
    pageTimer: false,
  },
  goal: null,
  last: null,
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
    } else {
      state = defaultState();
    }
  } catch {
    state = defaultState();
  }
  return state;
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

/**
 * Records a page as read today. Returns what happened so the UI can celebrate
 * milestones; returns null when the page had already been counted today.
 */
export function markPageRead(page: number): { firstToday: boolean; khatmaDone: boolean; newInKhatma: boolean } | null {
  const today = dayKey();
  const s = getState();
  const todayPages = s.log[today] ?? [];
  const alreadyToday = todayPages.includes(page);
  const inKhatma = s.khatma.read.includes(page);
  if (alreadyToday && inKhatma) return null;

  const read = inKhatma ? s.khatma.read : [...s.khatma.read, page].sort((a, b) => a - b);
  const khatmaDone = read.length >= TOTAL_PAGES;
  setState((prev) => ({
    ...prev,
    log: alreadyToday ? prev.log : { ...prev.log, [today]: [...todayPages, page] },
    khatma: khatmaDone
      ? {
          start: today,
          read: [],
          completed: [...prev.khatma.completed, { start: prev.khatma.start, end: today }],
        }
      : { ...prev.khatma, read },
  }));
  return { firstToday: !alreadyToday && todayPages.length === 0, khatmaDone, newInKhatma: !inKhatma };
}

export function restartKhatma() {
  setState((s) => ({ ...s, khatma: { ...s.khatma, start: dayKey(), read: [] } }));
}

export function exportData(): string {
  return JSON.stringify(getState(), null, 2);
}

export function importData(json: string) {
  const parsed = JSON.parse(json) as State;
  if (parsed?.v !== 1 || !parsed.settings || !parsed.khatma) throw new Error("Ce fichier ne vient pas de Wird.");
  setState(() => ({ ...defaultState(), ...parsed }));
}
