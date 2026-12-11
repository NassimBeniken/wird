"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Minimize2 } from "lucide-react";
import { updateSettings } from "@/lib/store";

const MAX = 4;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type View = { s: number; x: number; y: number };
const FIT: View = { s: 1, x: 0, y: 0 };

/**
 * A mushaf page that zooms like a photo: pinch to enlarge it around the
 * fingers, drag with one finger to move inside it, pinch back (or the button)
 * to see the whole page again. Pages don't turn while zoomed, so a drag never
 * flips the page by accident. Zoom goes back to the whole page when another
 * page comes on screen (`resetKey`).
 */
export function Zoomable({ children, resetKey }: { children: ReactNode; resetKey: unknown }) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const view = useRef<View>(FIT);
  const [zoomed, setZoomed] = useState(false);

  const paint = (next: View, animate = false) => {
    const el = content.current;
    const area = box.current;
    if (!el || !area) return;
    const w = area.clientWidth;
    const h = area.clientHeight;
    const s = clamp(next.s, 1, MAX);
    // Keep the page covering the frame: no empty margin appears while moving.
    const v = { s, x: clamp(next.x, w - w * s, 0), y: clamp(next.y, h - h * s, 0) };
    view.current = v;
    el.style.transition = animate ? "transform 220ms ease" : "";
    el.style.transform = v.s === 1 ? "" : `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.s})`;
    setZoomed(v.s > 1.02);
  };

  const reset = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    paint(FIT, !reduce);
  };

  useEffect(() => {
    if (view.current.s !== 1) paint(FIT);
  }, [resetKey]);

  useEffect(() => {
    const area = box.current;
    if (!area) return;
    let pinch: { d: number; px: number; py: number; s: number } | null = null;
    let drag: { x: number; y: number; vx: number; vy: number } | null = null;
    let frame = 0;
    const local = (x: number, y: number) => {
      const r = area.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    const schedule = (next: View) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => paint(next));
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const [a, b] = [e.touches[0], e.touches[1]];
        const m = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        const v = view.current;
        // The point of the page under the fingers, in unzoomed coordinates.
        pinch = {
          d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
          px: (m.x - v.x) / v.s,
          py: (m.y - v.y) / v.s,
          s: v.s,
        };
        drag = null;
      } else if (e.touches.length === 1 && view.current.s > 1) {
        const t = e.touches[0];
        drag = { x: t.clientX, y: t.clientY, vx: view.current.x, vy: view.current.y };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        const [a, b] = [e.touches[0], e.touches[1]];
        const m = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        const s = clamp((pinch.s * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) / pinch.d, 1, MAX);
        schedule({ s, x: m.x - pinch.px * s, y: m.y - pinch.py * s });
      } else if (drag && e.touches.length === 1) {
        e.preventDefault();
        const t = e.touches[0];
        schedule({ s: view.current.s, x: drag.vx + t.clientX - drag.x, y: drag.vy + t.clientY - drag.y });
      }
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length === 1 && view.current.s > 1) {
        const t = e.touches[0];
        drag = { x: t.clientX, y: t.clientY, vx: view.current.x, vy: view.current.y };
      }
      if (e.touches.length === 0) drag = null;
    };
    // iOS Safari would otherwise zoom the whole screen.
    const onGesture = (e: Event) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const m = local(e.clientX, e.clientY);
      const v = view.current;
      const s = clamp(v.s * Math.exp(-e.deltaY * 0.01), 1, MAX);
      schedule({ s, x: m.x - ((m.x - v.x) / v.s) * s, y: m.y - ((m.y - v.y) / v.s) * s });
    };

    area.addEventListener("touchstart", onStart, { passive: true });
    area.addEventListener("touchmove", onMove, { passive: false });
    area.addEventListener("touchend", onEnd);
    area.addEventListener("touchcancel", onEnd);
    area.addEventListener("gesturestart", onGesture);
    area.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      area.removeEventListener("touchstart", onStart);
      area.removeEventListener("touchmove", onMove);
      area.removeEventListener("touchend", onEnd);
      area.removeEventListener("touchcancel", onEnd);
      area.removeEventListener("gesturestart", onGesture);
      area.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={box} className="relative h-full overflow-hidden" data-zoomed={zoomed || undefined}>
      <div ref={content} className="h-full origin-top-left">
        {children}
      </div>
      {zoomed && (
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2 px-3" dir="ltr">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              reset();
            }}
            className="flex h-10 items-center gap-2 rounded-full bg-foreground/85 px-4 text-[14px] text-background shadow-sm backdrop-blur"
          >
            <Minimize2 className="size-4" aria-hidden />
            Page entière
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              updateSettings({ mode: "pages" });
            }}
            className="flex h-10 items-center rounded-full bg-foreground/85 px-4 text-[14px] text-background shadow-sm backdrop-blur"
          >
            Lire en grand texte
          </button>
        </div>
      )}
    </div>
  );
}
