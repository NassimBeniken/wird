"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { loadPage, pageIfLoaded, type Page } from "./quran";

export function usePage(n: number | null): { page: Page | null; error: string | null } {
  const [state, setState] = useState<{ n: number | null; page: Page | null; error: string | null }>({
    n: null,
    page: null,
    error: null,
  });
  useEffect(() => {
    if (n == null) return;
    let alive = true;
    loadPage(n).then(
      (page) => alive && setState({ n, page, error: null }),
      (e: Error) => alive && setState({ n, page: null, error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, [n]);
  if (state.n !== n) return { page: n == null ? null : pageIfLoaded(n), error: null };
  return { page: state.page, error: state.error };
}

export type Segments =
  | { kind: "none" }
  | { kind: "side-by-side"; hinge: number; first: number; second: number }
  | { kind: "stacked"; hinge: number; top: number; bottom: number };

type ViewportWithSegments = { segments?: DOMRect[] | null };

function readSegments(): Segments {
  if (typeof window === "undefined") return { kind: "none" };
  const vp = (window as unknown as { viewport?: ViewportWithSegments }).viewport;
  const segs = vp?.segments;
  if (!segs || segs.length !== 2) return { kind: "none" };
  const [a, b] = segs;
  if (Math.abs(a.top - b.top) < 1) {
    const [l, r] = a.left < b.left ? [a, b] : [b, a];
    return { kind: "side-by-side", hinge: Math.max(0, r.left - l.right), first: l.width, second: r.width };
  }
  const [t, btm] = a.top < b.top ? [a, b] : [b, a];
  return { kind: "stacked", hinge: Math.max(0, btm.top - t.bottom), top: t.height, bottom: btm.height };
}

let segCache: Segments = { kind: "none" };
let segKey = "";
function segmentsSnapshot(): Segments {
  const next = readSegments();
  const key = JSON.stringify(next);
  if (key !== segKey) {
    segKey = key;
    segCache = next;
  }
  return segCache;
}

function subscribeResize(cb: () => void) {
  window.addEventListener("resize", cb);
  screen.orientation?.addEventListener?.("change", cb);
  return () => {
    window.removeEventListener("resize", cb);
    screen.orientation?.removeEventListener?.("change", cb);
  };
}

/**
 * Foldables: Viewport Segments API (Chrome 138+ on Android foldables).
 * Safari has no equivalent; on iPhone the open screen is one continuous
 * display, handled through its proportions (see useViewport).
 */
export function useSegments(): Segments {
  return useSyncExternalStore(subscribeResize, segmentsSnapshot, () => ({ kind: "none" }) as Segments);
}

let vpCache = { w: 0, h: 0 };
function viewportSnapshot() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w !== vpCache.w || h !== vpCache.h) vpCache = { w, h };
  return vpCache;
}
const SERVER_VP = { w: 390, h: 844 };

export function useViewport(): { w: number; h: number } {
  return useSyncExternalStore(subscribeResize, viewportSnapshot, () => SERVER_VP);
}

/**
 * Two pages side by side when the screen looks like an open book:
 * a foldable unfolded across its hinge, or a wide-enough, not-too-tall screen
 * (iPhone Duo / Galaxy Fold inner screen, tablets, desktops).
 */
export function wantsSpread(pref: "auto" | "single" | "double", vp: { w: number; h: number }, seg: Segments): boolean {
  if (pref === "single") return false;
  if (pref === "double") return true;
  if (seg.kind === "side-by-side") return true;
  return vp.w >= 640 && vp.h >= 480 && vp.w / vp.h >= 0.78;
}
