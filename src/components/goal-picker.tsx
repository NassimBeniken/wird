"use client";

import { useState } from "react";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { TOTAL_PAGES } from "@/lib/quran";
import { setGoal, type Goal } from "@/lib/store";
import { cn } from "@/lib/utils";

const PRESETS: { goal: Goal; title: string; detail: string }[] = [
  {
    goal: { kind: "khatma", days: 30 },
    title: "Le Coran en 30 jours",
    detail: "Environ 20 pages par jour, un juz par jour.",
  },
  { goal: { kind: "daily", pages: 5 }, title: "5 pages par jour", detail: "Une khatma tous les 4 mois." },
  {
    goal: { kind: "daily", pages: 1 },
    title: "Une page par jour",
    detail: "Pour installer l’habitude, sans pression.",
  },
];

function sameGoal(a: Goal | null, b: Goal) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Quick choice of a reading rhythm. */
export function GoalPresets({ current, onDone }: { current: Goal | null; onDone?: () => void }) {
  return (
    <div className="space-y-2">
      {PRESETS.map((p) => {
        const active = sameGoal(current, p.goal);
        return (
          <button
            key={p.title}
            type="button"
            onClick={() => {
              setGoal(p.goal);
              onDone?.();
            }}
            className={cn(
              "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
              active ? "border-lapis bg-lapis-soft" : "border-line bg-surface hover:border-lapis/50",
            )}
          >
            <span>
              <span className="block font-serif text-[18px]">{p.title}</span>
              <span className="block text-[14px] text-muted-foreground">{p.detail}</span>
            </span>
            <span
              aria-hidden
              className={cn("size-4 shrink-0 rounded-full border", active ? "border-lapis bg-lapis" : "border-line")}
            />
          </button>
        );
      })}
    </div>
  );
}

type Kind = Goal["kind"];

/** Full goal editor: khatma in N days, pages per day, or pages per week. */
export function GoalEditor({ current }: { current: Goal | null }) {
  const [kind, setKind] = useState<Kind>(current?.kind ?? "khatma");
  const [days, setDays] = useState(current?.kind === "khatma" ? current.days : 30);
  const [daily, setDaily] = useState(current?.kind === "daily" ? current.pages : 5);
  const [weekly, setWeekly] = useState(current?.kind === "weekly" ? current.pages : 20);

  const goal: Goal =
    kind === "khatma" ? { kind, days } : kind === "daily" ? { kind, pages: daily } : { kind, pages: weekly };
  const unchanged = sameGoal(current, goal);

  return (
    <div className="space-y-5">
      <Segmented<Kind>
        label="Type d’objectif"
        value={kind}
        onChange={setKind}
        options={[
          { value: "khatma", label: "Khatma" },
          { value: "daily", label: "Par jour" },
          { value: "weekly", label: "Par semaine" },
        ]}
      />
      {kind === "khatma" && (
        <Stepper
          label="Finir le Coran en"
          unit="jours"
          value={days}
          onChange={setDays}
          min={3}
          max={365}
          steps={[7, 15, 30, 60, 90, 180]}
          note={`Environ ${Math.ceil(TOTAL_PAGES / days)} pages par jour.`}
        />
      )}
      {kind === "daily" && (
        <Stepper
          label="Lire chaque jour"
          unit={daily > 1 ? "pages" : "page"}
          value={daily}
          onChange={setDaily}
          min={1}
          max={60}
          steps={[1, 2, 5, 10, 20]}
          note={`Une khatma tous les ${Math.ceil(TOTAL_PAGES / daily)} jours.`}
        />
      )}
      {kind === "weekly" && (
        <Stepper
          label="Lire chaque semaine"
          unit="pages"
          value={weekly}
          onChange={setWeekly}
          min={2}
          max={300}
          steps={[7, 14, 20, 40, 70]}
          note="Wird répartit ce qu’il reste sur les jours restants de la semaine."
        />
      )}
      <Button className="h-11 w-full rounded-xl text-[15px]" disabled={unchanged} onClick={() => setGoal(goal)}>
        {unchanged ? "Objectif en cours" : "Enregistrer l’objectif"}
      </Button>
    </div>
  );
}

function Stepper({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  steps,
  note,
}: {
  label: string;
  unit: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  steps: number[];
  note: string;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div>
      <p className="text-[15px] text-muted-foreground">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          className="size-11 rounded-full border border-line text-xl"
          onClick={() => onChange(clamp(value - 1))}
          aria-label="Moins"
        >
          −
        </button>
        <p className="min-w-28 text-center font-serif text-3xl tabular-nums" aria-live="polite">
          {value} <span className="text-lg text-muted-foreground">{unit}</span>
        </p>
        <button
          type="button"
          className="size-11 rounded-full border border-line text-xl"
          onClick={() => onChange(clamp(value + 1))}
          aria-label="Plus"
        >
          +
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {steps.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onChange(s)}
            className={cn(
              "h-9 rounded-full border px-3.5 text-[14px] tabular-nums",
              s === value ? "border-lapis bg-lapis-soft text-lapis" : "border-line text-muted-foreground",
            )}
          >
            {s}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-muted-foreground">{note}</p>
    </div>
  );
}
