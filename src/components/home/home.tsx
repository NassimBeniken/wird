"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Settings2 } from "lucide-react";
import { GoalPresets } from "@/components/goal-picker";
import { Rosette } from "@/components/rosette";
import { dayKey, fromDayKey, hijriDate, longDate, weekStart, addDays } from "@/lib/dates";
import { juzProgress, streak, todayPlan, todayWird } from "@/lib/progress";
import { juzOfPage, loadVerse, surah, surahOfPage, TOTAL_PAGES, verseOfDay, type Verse } from "@/lib/quran";
import { useHydrated, useStore, type State } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Home() {
  const hydrated = useHydrated();
  const state = useStore((s) => s);
  if (!hydrated) return <div className="h-dvh" />;
  return <HomeInner state={state} />;
}

function HomeInner({ state }: { state: State }) {
  const today = dayKey();
  const st = streak(state, today);
  const read = state.khatma.read.length;

  return (
    <main className="safe-top mx-auto max-w-2xl px-5 pb-6">
      <header className="flex items-start justify-between pt-7">
        <div>
          <p className="flex items-baseline gap-3">
            <span className="font-serif text-[2.1rem] leading-none italic">Wird</span>
            <span className="font-quran text-[1.5rem] leading-none text-gold" lang="ar">
              وِرْد
            </span>
          </p>
          <p className="mt-2 text-[14px] text-muted-foreground first-letter:uppercase">
            {longDate()}
            <span className="text-line"> / </span>
            {hijriDate()}
          </p>
        </div>
        <Link
          href="/reglages"
          className="-mr-2 flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          aria-label="Réglages"
        >
          <Settings2 className="size-[22px]" />
        </Link>
      </header>

      {state.goal ? <WirdCard state={state} today={today} /> : <GoalCard state={state} />}
      {state.goal && !state.reminder && (
        <Link
          href="/reglages#rappel"
          className="mt-3 inline-flex items-center gap-2 px-1 text-[14px] text-lapis underline-offset-4 hover:underline"
        >
          <Bell className="size-4" aria-hidden />
          Recevoir un rappel chaque jour
        </Link>
      )}

      {/* The rest stays quiet: today's portion is what the screen is for. */}
      <section className="mt-8 grid grid-cols-[1fr_auto] items-center gap-5" aria-label="Série et khatma">
        <div>
          <h2 className="font-serif text-[1.15rem]">
            {st.days === 0 ? "Ta série commence aujourd’hui" : `${st.days} jour${st.days > 1 ? "s" : ""} de suite`}
          </h2>
          <WeekDots state={state} today={today} graceDays={st.graceDays} />
          {st.graceDays.length > 0 && (
            <p className="mt-2 text-[13px] text-muted-foreground">Un jour manqué par semaine est pardonné.</p>
          )}
        </div>
        <Link href="/progres" className="flex w-24 flex-col items-center gap-1.5" aria-label="Voir ma khatma">
          <Rosette progress={juzProgress(state)} current={juzOfPage(state.cursor)}>
            <span className="text-[12px] leading-none tabular-nums text-muted-foreground">
              {Math.floor((read / TOTAL_PAGES) * 100)} %
            </span>
          </Rosette>
          <span className="text-[12px] text-muted-foreground">Khatma</span>
        </Link>
      </section>

      <VerseOfTheDay />
    </main>
  );
}

/** The heart of the screen: what to read today, how long it takes, and one button. */
function WirdCard({ state, today }: { state: State; today: string }) {
  const plan = todayPlan(state, today);
  const wird = todayWird(state, today);
  const s = surahOfPage(wird.from);
  const started = wird.readToday > 0;
  const last = state.last;
  const href = last?.key && last.page === state.cursor ? `/lire?v=${last.key}` : `/lire?p=${state.cursor}`;
  const range = wird.to > wird.from ? `Pages ${wird.from} à ${wird.to}` : `Page ${wird.from}`;

  return (
    <section
      className="mt-6 rounded-[28px] border border-line bg-surface px-5 pt-5 pb-5 shadow-[0_18px_40px_-30px_rgb(0_0_0/0.35)]"
      aria-labelledby="wird-title"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="wird-title" className="font-serif text-[1.55rem] leading-tight">
          Wird du jour
        </h2>
        <Link href="/progres#objectif" className="text-[14px] text-muted-foreground underline-offset-4 hover:underline">
          {plan.summary}
        </Link>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-serif text-[1.25rem]">{s.tr}</p>
          <p className="mt-0.5 text-[15px] text-muted-foreground tabular-nums">
            {range}
            {!wird.done && <>, environ {wird.minutesLeft} min</>}
          </p>
        </div>
        <span className="shrink-0 font-quran text-[2.1rem] leading-none text-gold" aria-hidden>
          {surah(s.id).ar}
        </span>
      </div>

      <WirdDots read={wird.readToday} target={wird.target} />

      {wird.done ? (
        <>
          <p className="mt-3 text-[15px]">
            Accompli : {wird.readToday} page{wird.readToday > 1 ? "s" : ""} aujourd’hui. Tout ce que tu lis en plus
            avance ta khatma.
          </p>
          <Link
            href={href}
            className="mt-4 flex min-h-12 items-center justify-center rounded-2xl bg-secondary px-5 text-[16px] font-medium transition-colors hover:bg-secondary/80"
          >
            Lire encore, page {state.cursor}
          </Link>
        </>
      ) : (
        <>
          {plan.late && (
            <p className="mt-3 text-[14px] text-muted-foreground">
              Cette khatma prend plus de temps que prévu. Aucun souci : on continue au même rythme.
            </p>
          )}
          <Link
            href={href}
            className="mt-4 flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-lapis px-5 py-3 text-primary-foreground transition-[filter] hover:brightness-110 active:brightness-95"
          >
            <span className="text-[17px] font-medium">{started ? "Continuer" : "Commencer"}</span>
            <span className="text-[15px] tabular-nums opacity-85">page {state.cursor}</span>
          </Link>
        </>
      )}
    </section>
  );
}

function WirdDots({ read, target }: { read: number; target: number }) {
  const label = `${read} page${read > 1 ? "s" : ""} lue${read > 1 ? "s" : ""} sur ${target}`;
  if (target > 20) {
    return (
      <div className="mt-4">
        <div className="h-2 overflow-hidden rounded-full bg-secondary" role="img" aria-label={label}>
          <div
            className="h-full rounded-full bg-gold transition-[width] duration-500"
            style={{ width: `${Math.min(1, read / target) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground tabular-nums">{label}</p>
      </div>
    );
  }
  return (
    <div className="mt-4 flex items-center gap-3">
      <ol className="flex flex-1 gap-1.5" role="img" aria-label={label}>
        {Array.from({ length: target }, (_, i) => (
          <li
            key={i}
            className={cn(
              "h-2 flex-1 rounded-full transition-colors duration-300",
              i < read ? "bg-gold" : "bg-secondary",
            )}
          />
        ))}
      </ol>
      <span className="text-[13px] text-muted-foreground tabular-nums">
        {Math.min(read, target)}/{target}
      </span>
    </div>
  );
}

function GoalCard({ state }: { state: State }) {
  return (
    <section className="mt-6 rounded-[28px] border border-line bg-surface p-5" aria-labelledby="goal">
      <h2 id="goal" className="font-serif text-[1.55rem]">
        Choisis ton rythme
      </h2>
      <p className="mt-1 mb-4 text-[15px] text-muted-foreground">
        Un peu chaque jour vaut mieux que beaucoup de temps en temps. Tu pourras le changer quand tu veux.
      </p>
      <GoalPresets current={state.goal} />
      <Link
        href="/progres#objectif"
        className="mt-3 inline-block text-[15px] text-lapis underline-offset-4 hover:underline"
      >
        Autre objectif
      </Link>
    </section>
  );
}

const DAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

function WeekDots({ state, today, graceDays }: { state: State; today: string; graceDays: string[] }) {
  const start = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <ol className="mt-3 grid max-w-[17rem] grid-cols-7 gap-1.5" aria-label="Cette semaine">
      {days.map((d, i) => {
        const pages = state.log[d]?.length ?? 0;
        const isToday = d === today;
        const future = d > today;
        const grace = graceDays.includes(d);
        const label = fromDayKey(d).toLocaleDateString("fr-FR", { weekday: "long" });
        return (
          <li key={d} className="flex flex-col items-center gap-1.5">
            <span className={cn("text-[11px]", isToday ? "font-medium text-foreground" : "text-muted-foreground")}>
              {DAY_LETTERS[i]}
            </span>
            <span
              aria-label={`${label} : ${pages > 0 ? `${pages} pages` : grace ? "jour de grâce" : future ? "à venir" : "pas de lecture"}`}
              className={cn(
                "flex size-7 items-center justify-center rounded-full text-[11px] tabular-nums",
                pages > 0 && "bg-gold text-[#1e1c18]",
                pages === 0 && grace && "border border-dashed border-gold",
                pages === 0 && !grace && !future && "bg-secondary",
                future && "border border-line",
                isToday && pages === 0 && "border-2 border-lapis bg-transparent",
              )}
            >
              {pages > 0 ? pages : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function VerseOfTheDay() {
  const key = verseOfDay();
  const [verse, setVerse] = useState<Verse | null>(null);
  useEffect(() => {
    let alive = true;
    loadVerse(key).then((v) => alive && setVerse(v ?? null));
    return () => {
      alive = false;
    };
  }, [key]);
  const s = surah(Number(key.split(":")[0]));
  return (
    <section className="mt-8 border-t border-line pt-6" aria-labelledby="votd">
      <h2 id="votd" className="text-[14px] text-muted-foreground">
        Le verset du jour
      </h2>
      {verse ? (
        <figure className="mt-4">
          <p dir="rtl" lang="ar" className="font-quran text-right text-[1.35rem] leading-[2.1] text-[var(--ink-verse)]">
            {verse.ar}
          </p>
          <blockquote className="mt-2 font-serif text-[16.5px] leading-[1.65]">{verse.fr}</blockquote>
          <figcaption className="mt-3 flex items-center justify-between text-[14px] text-muted-foreground">
            <span>
              {s.tr}, {key}
            </span>
            <Link href={`/lire?v=${key}&m=lecture`} className="text-lapis underline-offset-4 hover:underline">
              Lire la suite
            </Link>
          </figcaption>
        </figure>
      ) : (
        <div className="mt-4 h-40" aria-busy />
      )}
    </section>
  );
}
