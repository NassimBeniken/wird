"use client";

import { useSyncExternalStore } from "react";
import { parseKey, surah } from "./quran";

/**
 * Recitation, one audio file per verse (everyayah.com), played back to back.
 * One player for the whole app: the reader subscribes to know which verse is
 * being recited, to highlight it and turn the page.
 */
export const RECITERS = [
  { id: "alafasy", name: "Mishary Alafasy", folder: "Alafasy_128kbps" },
  { id: "husary", name: "Mahmoud Al-Husary", folder: "Husary_128kbps" },
  { id: "abdulbasit", name: "Abdul Basit (murattal)", folder: "Abdul_Basit_Murattal_192kbps" },
  { id: "minshawi", name: "Al-Minshawi (murattal)", folder: "Minshawy_Murattal_128kbps" },
  { id: "sudais", name: "Abdurrahman As-Sudais", folder: "Abdurrahmaan_As-Sudais_192kbps" },
  { id: "muaiqly", name: "Maher Al-Muaiqly", folder: "MaherAlMuaiqly128kbps" },
] as const;

export type ReciterId = (typeof RECITERS)[number]["id"];

export function reciter(id: string) {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0];
}

export type PlayerState = {
  /** Verse being recited, or the one paused on. Null when the player is closed. */
  key: string | null;
  /** The basmala read before a surah's first verse. */
  basmala: boolean;
  playing: boolean;
  loading: boolean;
  error: boolean;
  reciter: string;
};

let state: PlayerState = {
  key: null,
  basmala: false,
  playing: false,
  loading: false,
  error: false,
  reciter: "alafasy",
};
const listeners = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let preload: HTMLAudioElement | null = null;

function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function usePlayer(): PlayerState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

function pad(n: number) {
  return String(n).padStart(3, "0");
}

export function verseUrl(key: string, reciterId: string): string {
  const [s, a] = parseKey(key);
  return `https://everyayah.com/data/${reciter(reciterId).folder}/${pad(s)}${pad(a)}.mp3`;
}

/** Next verse of the Quran, or null after the last one. */
export function nextKey(key: string): string | null {
  const [s, a] = parseKey(key);
  if (a < surah(s).n) return `${s}:${a + 1}`;
  return s < 114 ? `${s + 1}:1` : null;
}

export function previousKey(key: string): string | null {
  const [s, a] = parseKey(key);
  if (a > 1) return `${s}:${a - 1}`;
  return s > 1 ? `${s - 1}:${surah(s - 1).n}` : null;
}

/** Every surah opens with the basmala, except Al-Fatiha (where it is verse 1) and At-Tawba. */
function needsBasmala(key: string) {
  const [s, a] = parseKey(key);
  return a === 1 && s !== 1 && s !== 9;
}

function element(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "auto";
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("playing", () => set({ playing: true, loading: false, error: false }));
  audio.addEventListener("pause", () => set({ playing: false }));
  audio.addEventListener("waiting", () => set({ loading: true }));
  audio.addEventListener("error", () => set({ playing: false, loading: false, error: true }));
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", () => resume());
    navigator.mediaSession.setActionHandler("pause", () => pause());
    navigator.mediaSession.setActionHandler("nexttrack", () => skip(1));
    navigator.mediaSession.setActionHandler("previoustrack", () => skip(-1));
  }
  return audio;
}

function load(key: string, basmala: boolean) {
  const el = element();
  set({ key, basmala, loading: true, error: false });
  el.src = basmala ? verseUrl("1:1", state.reciter) : verseUrl(key, state.reciter);
  void el.play().catch(() => set({ playing: false, loading: false }));
  // Fetch the next verse while this one plays, so there is no gap between them.
  const next = basmala ? key : nextKey(key);
  if (next) {
    preload ??= new Audio();
    preload.preload = "auto";
    preload.src = verseUrl(next, state.reciter);
  }
  if ("mediaSession" in navigator) {
    const [s, a] = parseKey(key);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: basmala ? `${surah(s).tr}, basmala` : `${surah(s).tr}, verset ${a}`,
      artist: reciter(state.reciter).name,
      album: "Wird",
    });
  }
}

function onEnded() {
  if (!state.key) return;
  if (state.basmala) return load(state.key, false);
  const next = nextKey(state.key);
  if (!next) return set({ playing: false });
  load(next, needsBasmala(next));
}

/** Starts reciting from a verse (must be called from a tap, for iOS). */
export function play(key: string, reciterId: string) {
  set({ reciter: reciterId });
  load(key, needsBasmala(key));
}

export function pause() {
  audio?.pause();
}

export function resume() {
  if (!state.key) return;
  if (state.error) return load(state.key, state.basmala);
  void element()
    .play()
    .catch(() => set({ playing: false }));
}

export function skip(direction: 1 | -1) {
  if (!state.key) return;
  const target = direction === 1 ? nextKey(state.key) : state.basmala ? state.key : previousKey(state.key);
  if (target) load(target, direction === 1 && needsBasmala(target));
}

/** Switches voice and carries on from the same verse. */
export function changeReciter(reciterId: string) {
  if (state.reciter === reciterId) return;
  set({ reciter: reciterId });
  if (state.key && state.playing) load(state.key, state.basmala);
}

export function stop() {
  audio?.pause();
  audio?.removeAttribute("src");
  set({ key: null, basmala: false, playing: false, loading: false, error: false });
}
