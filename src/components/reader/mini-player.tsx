"use client";

import { Loader2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { pause, reciter, resume, skip, stop, usePlayer } from "@/lib/audio";
import { parseKey, surah } from "@/lib/quran";
import { cn } from "@/lib/utils";

/** Compact recitation controls, shown while a recitation is open. */
export function MiniPlayer() {
  const p = usePlayer();
  if (!p.key) return null;
  const [s, a] = parseKey(p.key);
  return (
    <div
      role="region"
      aria-label="Récitation"
      className="flex h-12 items-center gap-1 rounded-full border border-line bg-surface/95 pr-1.5 pl-4 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.45)] backdrop-blur-md"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-medium">
          {surah(s).tr}, {p.basmala ? "basmala" : `verset ${a}`}
        </p>
        <p className={cn("truncate text-[12px]", p.error ? "text-destructive" : "text-muted-foreground")}>
          {p.error ? "Pas de connexion pour l’audio" : reciter(p.reciter).name}
        </p>
      </div>
      <PlayerButton label="Verset précédent" onClick={() => skip(-1)}>
        <SkipBack className="size-[18px]" />
      </PlayerButton>
      <PlayerButton label={p.playing ? "Pause" : "Lecture"} onClick={() => (p.playing ? pause() : resume())} primary>
        {p.loading && p.playing === false && !p.error ? (
          <Loader2 className="size-[18px] animate-spin" />
        ) : p.playing ? (
          <Pause className="size-[18px]" />
        ) : (
          <Play className="size-[18px] translate-x-px" />
        )}
      </PlayerButton>
      <PlayerButton label="Verset suivant" onClick={() => skip(1)}>
        <SkipForward className="size-[18px]" />
      </PlayerButton>
      <PlayerButton label="Fermer la récitation" onClick={stop}>
        <X className="size-[18px]" />
      </PlayerButton>
    </div>
  );
}

function PlayerButton({
  label,
  onClick,
  primary,
  children,
}: {
  label: string;
  onClick: () => void;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full transition-colors",
        primary
          ? "bg-lapis text-primary-foreground hover:brightness-110"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
