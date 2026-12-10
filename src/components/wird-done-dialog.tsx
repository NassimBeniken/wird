"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { addDays, dayKey } from "@/lib/dates";
import { streak, todayPlan } from "@/lib/progress";
import { surahOfPage, TOTAL_PAGES } from "@/lib/quran";
import { useStore } from "@/lib/store";

/**
 * Shown right after the page that completes today's wird is turned:
 * the reader knows they are done and where tomorrow starts.
 */
export function WirdDoneDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const state = useStore((s) => s);
  const today = dayKey();
  const plan = todayPlan(state, today);
  const days = streak(state, today).days;
  // Tomorrow's portion, at the same pace, from where the khatma now stands.
  const tomorrow = todayPlan(state, addDays(today, 1));
  const from = state.cursor;
  const to = Math.min(TOTAL_PAGES, from + Math.max(tomorrow.target, 1) - 1);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-3xl p-7 text-center" showCloseButton={false}>
        <WirdSeal />
        <DialogTitle className="mt-3 font-serif text-[1.65rem]">Wird du jour accompli</DialogTitle>
        <DialogDescription className="text-[16px] leading-relaxed">
          {plan.readToday} page{plan.readToday > 1 ? "s" : ""} lue{plan.readToday > 1 ? "s" : ""} aujourd’hui
          {days > 1 ? `, ${days} jours de suite` : ""}. Qu’Allah l’accepte de toi.
        </DialogDescription>
        <p className="mt-1 rounded-2xl bg-secondary px-4 py-3 text-[15px]">
          Demain : {surahOfPage(from).tr}, page{to > from ? `s ${from} à ${to}` : ` ${from}`}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <Button className="h-11 rounded-xl text-[15px]" onClick={() => router.push("/")}>
            Terminer
          </Button>
          <Button variant="ghost" className="h-11 rounded-xl text-[15px]" onClick={() => onOpenChange(false)}>
            Continuer à lire
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A small gold eight-pointed star, the mark used for completed portions. */
function WirdSeal() {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 30 : 23;
    const a = ((i * 22.5 - 90) * Math.PI) / 180;
    pts.push(`${(32 + r * Math.cos(a)).toFixed(2)},${(32 + r * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <svg
      viewBox="0 0 64 64"
      className="mx-auto size-16 motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-500"
      aria-hidden
    >
      <polygon points={pts.join(" ")} fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="1.5" />
      <path
        d="M22 33l7 7 13-15"
        fill="none"
        stroke="var(--gold)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
