"use client";

import Link from "next/link";
import { useState } from "react";
import { PageTitle } from "@/components/app-shell";
import { GoalEditor } from "@/components/goal-picker";
import { Rosette } from "@/components/rosette";
import { Button } from "@/components/ui/button";
import { addDays, dayKey, fromDayKey, weekStart } from "@/lib/dates";
import { juzProgress, nextUnread, streak, todayPlan, totals } from "@/lib/progress";
import { juzList, juzOfPage, toArabicNumber, TOTAL_PAGES } from "@/lib/quran";
import { restartKhatma, useHydrated, useStore, type State } from "@/lib/store";
import { cn } from "@/lib/utils";

export function ProgressView() {
  const hydrated = useHydrated();
  const state = useStore((s) => s);
  return (
    <main className="mx-auto max-w-2xl">
      <PageTitle title="Progrès" />
      {hydrated ? <ProgressInner state={state} /> : <div className="h-dvh" />}
    </main>
  );
}

function ProgressInner({ state }: { state: State }) {
  const progress = juzProgress(state);
  const read = state.khatma.read.length;
  const t = totals(state);
  const st = streak(state);
  const plan = todayPlan(state);
  const next = nextUnread(state, 1);
  const started = fromDayKey(state.khatma.start).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="px-5 pb-8">
      <section className="flex flex-col items-center sm:flex-row sm:items-center sm:gap-8" aria-label="Khatma en cours">
        <div className="w-[min(72vw,260px)] shrink-0">
          <Rosette progress={progress} current={juzOfPage(state.last?.page ?? next)}>
            <span className="font-serif text-[2rem] leading-none tabular-nums">
              {Math.floor((read / TOTAL_PAGES) * 100)} %
            </span>
            <span className="mt-1 text-[13px] text-muted-foreground">de la khatma</span>
          </Rosette>
        </div>
        <div className="mt-5 w-full sm:mt-0">
          <p className="font-serif text-[1.4rem]">
            {read} page{read > 1 ? "s" : ""} sur {TOTAL_PAGES}
          </p>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Khatma commencée le {started}
            {t.khatmas > 0 ? `, ${t.khatmas} déjà terminée${t.khatmas > 1 ? "s" : ""}` : ""}.
          </p>
          {read > 0 && read < TOTAL_PAGES && (
            <Link
              href={`/lire?p=${next}`}
              className="mt-2 inline-block text-[15px] text-lapis underline-offset-4 hover:underline"
            >
              Première page non lue : {next}
            </Link>
          )}
        </div>
      </section>

      <dl className="mt-8 grid grid-cols-3 border-y border-line">
        <Stat label={st.days > 1 ? "jours de suite" : "jour de suite"} value={st.days} />
        <Stat label={t.activeDays > 1 ? "jours de lecture" : "jour de lecture"} value={t.activeDays} />
        <Stat label={t.pages > 1 ? "pages lues" : "page lue"} value={t.pages} />
      </dl>

      <section className="mt-8" aria-labelledby="juz-grid">
        <h2 id="juz-grid" className="font-serif text-[1.45rem]">
          Les 30 juz
        </h2>
        <ol className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-10">
          {juzList.map((z, i) => {
            const pct = progress[i];
            return (
              <li key={z.n}>
                <Link
                  href={`/lire?p=${z.page}`}
                  className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-line"
                  aria-label={`Juz ${z.n} : ${Math.round(pct * 100)} % lu`}
                >
                  <span
                    className="absolute inset-x-0 bottom-0 bg-gold/80"
                    style={{ height: `${pct * 100}%` }}
                    aria-hidden
                  />
                  <span
                    className={cn(
                      "font-arabic relative text-[1.15rem]",
                      pct >= 0.55 ? "text-[#1e1c18]" : "text-foreground/80",
                    )}
                  >
                    {toArabicNumber(z.n)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <Heatmap state={state} />

      <section id="objectif" className="mt-10 scroll-mt-6 border-t border-line pt-6" aria-labelledby="goal-title">
        <h2 id="goal-title" className="font-serif text-[1.45rem]">
          Objectif
        </h2>
        <p className="mt-1 mb-4 text-[15px] text-muted-foreground">
          {state.goal
            ? `Aujourd’hui : ${plan.readToday} page${plan.readToday > 1 ? "s" : ""} sur ${plan.target}.`
            : "Pas encore d’objectif."}
        </p>
        <GoalEditor current={state.goal} />
      </section>

      <RestartKhatma />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="py-4 text-center">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="block font-serif text-[1.75rem] leading-tight tabular-nums">{value}</span>
        <span className="block text-[13px] text-muted-foreground" aria-hidden>
          {label}
        </span>
      </dd>
    </div>
  );
}

const WEEKS = 18;

function level(pages: number) {
  if (pages === 0) return 0;
  if (pages < 5) return 1;
  if (pages < 15) return 2;
  return 3;
}

function Heatmap({ state }: { state: State }) {
  const today = dayKey();
  const first = addDays(weekStart(today), -(WEEKS - 1) * 7);
  const weeks = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
  const fills = [
    "var(--secondary)",
    "color-mix(in oklab, var(--gold) 35%, var(--secondary))",
    "color-mix(in oklab, var(--gold) 68%, var(--secondary))",
    "var(--gold)",
  ];
  return (
    <section className="mt-10" aria-labelledby="heatmap">
      <h2 id="heatmap" className="font-serif text-[1.45rem]">
        Les dernières semaines
      </h2>
      <div
        className="mt-4 flex gap-[3px] overflow-x-auto pb-1"
        role="img"
        aria-label="Pages lues par jour sur les 18 dernières semaines"
      >
        {weeks.map((week, w) => (
          <div key={w} className="flex flex-1 flex-col gap-[3px]">
            {week.map((d) => {
              const pages = state.log[d]?.length ?? 0;
              const future = d > today;
              return (
                <span
                  key={d}
                  title={`${fromDayKey(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} : ${pages} page${pages > 1 ? "s" : ""}`}
                  className={cn(
                    "aspect-square min-w-3 rounded-[3px]",
                    future && "opacity-0",
                    d === today && "ring-1 ring-lapis",
                  )}
                  style={{ background: fills[level(pages)] }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[12px] text-muted-foreground">
        <span>0</span>
        {fills.map((f, i) => (
          <span key={i} className="size-3 rounded-[3px]" style={{ background: f }} />
        ))}
        <span>15+ pages</span>
      </div>
    </section>
  );
}

function RestartKhatma() {
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="mt-10 border-t border-line pt-6">
      <h2 className="font-serif text-[1.2rem]">Recommencer la khatma</h2>
      <p className="mt-1 text-[15px] text-muted-foreground">
        Remet la rosace à zéro. Ton historique de lecture et ta série sont conservés.
      </p>
      {confirm ? (
        <div className="mt-3 flex gap-2">
          <Button
            variant="destructive"
            className="h-11 rounded-xl px-4 text-[15px]"
            onClick={() => {
              restartKhatma();
              setConfirm(false);
            }}
          >
            Oui, recommencer à zéro
          </Button>
          <Button variant="ghost" className="h-11 rounded-xl px-4 text-[15px]" onClick={() => setConfirm(false)}>
            Garder ma progression
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="mt-3 h-11 rounded-xl px-4 text-[15px]" onClick={() => setConfirm(true)}>
          Recommencer
        </Button>
      )}
    </section>
  );
}
