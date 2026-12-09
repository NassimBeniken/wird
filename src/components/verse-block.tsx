"use client";

import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { phonetic } from "@/lib/phonetic";
import { type Verse } from "@/lib/quran";

export type Layers = { ar: boolean; tr: boolean; fr: boolean };

/** The verse-end mark of the KFGQPC font is part of the Arabic text. */
export function VerseBlock({
  verse,
  layers,
  arabicScale = 1,
  selected,
  onSelect,
  compact,
}: {
  verse: Verse;
  layers: Layers;
  arabicScale?: number;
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
          style={{ fontSize: `${(compact ? 1.45 : 1.75) * arabicScale}rem`, lineHeight: 2.05 }}
        >
          {verse.ar}
        </p>
      )}
      {(layers.tr || layers.fr) && (
        <div className={cn("flex gap-3", showAr && "mt-3")}>
          <span
            className="mt-[0.2em] w-7 shrink-0 text-right text-[13px] font-medium tabular-nums text-gold"
            aria-label={`Verset ${verse.a}`}
          >
            {verse.a}
          </span>
          <div className="min-w-0 space-y-1.5">
            {layers.tr && (
              <p
                className={cn("text-muted-foreground italic", compact ? "text-[15px]" : "text-[16.5px]")}
                lang="ar-Latn"
              >
                {reading}
              </p>
            )}
            {layers.fr && (
              <p className={cn("font-serif leading-[1.65]", compact ? "text-[16px]" : "text-[18px]")}>{verse.fr}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
