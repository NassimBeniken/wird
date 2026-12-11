"use client";

import { useEffect, useRef, type RefObject } from "react";

/** Size of the verse text in the text modes. */
export const TEXT_SCALE = { min: 0.8, max: 2.4 } as const;
/** Size of the mushaf: 1 is the printed page; above, its lines wrap like text. */
export const MUSHAF_SCALE = { min: 1, max: 3 } as const;
/** From this size the mushaf leaves its 15-line layout (a little past 1, so a light touch doesn't). */
export const MUSHAF_FLOW_FROM = 1.1;

export type PinchKind = "ts" | "ms";
const RANGE = { ts: TEXT_SCALE, ms: MUSHAF_SCALE };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const distance = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
const middle = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

/** The value to keep: rounded, and the mushaf goes back to its page under the flow size. */
function settle(kind: PinchKind, value: number) {
  const v = Math.round(value * 20) / 20;
  return kind === "ms" && v < MUSHAF_FLOW_FROM ? 1 : v;
}

/** Shows a size on the reader root, without a React render. */
export function paintSize(root: HTMLElement, kind: PinchKind, value: number) {
  root.style.setProperty(`--${kind}`, String(value));
  if (kind === "ms") root.toggleAttribute("data-mushaf-flow", value >= MUSHAF_FLOW_FROM);
}

/**
 * Pinching the verses makes them bigger or smaller instead of zooming the
 * screen: the lines wrap again and always fit the width, like in a reading app.
 * Zones are marked `data-pinch="ts"` (text, `--ts`) or `data-pinch="ms"`
 * (mushaf page, `--ms`); the element scrolled is the zone itself or its
 * `[data-pinch-scroller]`. The word or verse under the fingers stays where it
 * is while the size changes. Also works with a trackpad pinch (ctrl + wheel).
 *
 * While the fingers move, only CSS variables of the root change (no React
 * render); the size is saved once, when the fingers lift.
 */
export function usePinchSize(
  root: RefObject<HTMLElement | null>,
  sizes: Record<PinchKind, number>,
  commit: (kind: PinchKind, value: number) => void,
) {
  const latest = useRef({ sizes, commit });
  useEffect(() => {
    latest.current = { sizes, commit };
  });

  useEffect(() => {
    // Listens on the document: the reader swaps its root element when the mode changes.
    const inReader = (target: EventTarget | null) => !!root.current && root.current.contains(target as Node);
    let gesture: {
      kind: PinchKind;
      scroller: HTMLElement;
      startDistance: number;
      startScale: number;
      anchor: HTMLElement | null;
      /** Where in the anchor the fingers are, from 0 (top) to 1 (bottom). */
      fraction: number;
      scale: number;
    } | null = null;
    let frame = 0;
    let wheelTimer = 0;

    const start = (target: EventTarget | null, x: number, y: number, startDistance: number) => {
      if (!inReader(target)) return null;
      const zone = (target as Element | null)?.closest<HTMLElement>("[data-pinch]");
      const kind = zone?.dataset.pinch;
      if (!zone || (kind !== "ts" && kind !== "ms")) return null;
      const scroller = zone.querySelector<HTMLElement>("[data-pinch-scroller]") ?? zone;
      const anchor = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-k]") ?? null;
      const rect = anchor?.getBoundingClientRect();
      const scale = latest.current.sizes[kind];
      return {
        kind,
        scroller,
        startDistance,
        startScale: scale,
        anchor,
        fraction: rect && rect.height ? clamp((y - rect.top) / rect.height, 0, 1) : 0.5,
        scale,
      } as const;
    };

    const apply = (next: number, y: number) => {
      if (!gesture) return;
      const range = RANGE[gesture.kind];
      gesture.scale = clamp(next, range.min, range.max);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!gesture || !root.current) return;
        paintSize(root.current, gesture.kind, gesture.scale);
        // Keep what is under the fingers in place once the lines have wrapped again.
        const rect = gesture.anchor?.isConnected ? gesture.anchor.getBoundingClientRect() : null;
        if (rect) gesture.scroller.scrollTop += rect.top - (y - gesture.fraction * rect.height);
      });
    };

    const finish = () => {
      if (!gesture) return;
      const { kind } = gesture;
      const value = settle(kind, gesture.scale);
      gesture = null;
      cancelAnimationFrame(frame);
      // React may see no change (back to the saved size), so the screen is set here too.
      if (root.current) paintSize(root.current, kind, value);
      latest.current.commit(kind, value);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      const m = middle(e.touches);
      gesture = start(e.target, m.x, m.y, distance(e.touches));
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!gesture || e.touches.length !== 2) return;
      e.preventDefault();
      apply((gesture.startScale * distance(e.touches)) / gesture.startDistance, middle(e.touches).y);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) finish();
    };
    // iOS Safari zooms the whole screen on pinch unless its own gesture event is cancelled.
    const onGesture = (e: Event) => {
      if (inReader(e.target)) e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      gesture ??= start(e.target, e.clientX, e.clientY, 1);
      if (!gesture) return;
      e.preventDefault();
      apply(gesture.scale * Math.exp(-e.deltaY * 0.01), e.clientY);
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(finish, 250);
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd);
    document.addEventListener("touchcancel", onTouchEnd);
    document.addEventListener("gesturestart", onGesture);
    document.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("gesturestart", onGesture);
      document.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(frame);
      clearTimeout(wheelTimer);
    };
  }, [root]);
}
