"use client";

import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { phonetic } from "@/lib/phonetic";
import { type Verse } from "@/lib/quran";

export type Layers = { ar: boolean; tr: boolean; fr: boolean };

/**
 * The verse-end mark of the KFGQPC font is part of the Arabic text.
 * Every size follows `--ts`, the text size the reader sets (and changes live
 * while pinching, see lib/pinch.ts).
 */
export function VerseBlock({
  verse,
  layers,
  selected,
  onSelect,
  compact,
}: {
  verse: Verse;
  layers: Layers;
  selected?: boolean;
  onSelect?: (key: string) => void;
  compact?: boolean;
}) {
  const showAr = layers.ar || (!layers.tr && !layers.fr);
  const reading = useMemo(() => (layers.tr ? phonetic(verse.ar) : ""), [layers.tr, verse.ar]);
  return (
    <div
      id={`v-${verse.s}-${verse.a}`}
      data-k={verse.k}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        onSelect(verse.k);
      }}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect(verse.k);
        }
      }}
      className={cn(
        "group relative scroll-mt-24 rounded-xl transition-colors",
        compact ? "px-3 py-3" : "px-4 py-5 sm:px-6",
        onSelect && "cursor-pointer",
        selected ? "bg-lapis-soft/70" : onSelect && "hover:bg-foreground/[0.03]",
      )}
    >
      {showAr && (
        <p
          dir="rtl"
          lang="ar"
          className="font-quran text-right text-[var(--ink-verse)]"
          style={{ fontSize: `calc(${compact ? 1.45 : 1.75}rem * var(--ts, 1))`, lineHeight: 2.05 }}
        >
          {verse.ar}
        </p>
      )}
      {(layers.tr || layers.fr) && (
        <div className={cn("flex gap-3", showAr && "mt-3")}>
          <span
            className="mt-[0.2em] min-w-7 shrink-0 text-right font-medium tabular-nums text-gold"
            style={{ fontSize: "calc(13px * var(--ts, 1))" }}
            aria-label={`Verset ${verse.a}`}
          >
            {verse.a}
          </span>
          <div className="min-w-0 space-y-1.5">
            {layers.tr && (
              <p
                className="text-muted-foreground italic"
                style={{ fontSize: `calc(${compact ? 15 : 16.5}px * var(--ts, 1))` }}
                lang="ar-Latn"
              >
                {reading}
              </p>
            )}
            {layers.fr && (
              <p
                className="font-serif leading-[1.65]"
                style={{ fontSize: `calc(${compact ? 16 : 18}px * var(--ts, 1))` }}
              >
                {verse.fr}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
