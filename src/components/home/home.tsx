"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import { GoalPresets } from "@/components/goal-picker";
import { Rosette } from "@/components/rosette";
import { dayKey, fromDayKey, hijriDate, longDate, weekStart, addDays } from "@/lib/dates";
import { juzProgress, nextUnread, streak, todayPlan } from "@/lib/progress";
import {
  juzOfPage,
  loadVerse,
  surah,
  surahOfPage,
  toArabicNumber,
  TOTAL_PAGES,
  verseOfDay,
  type Verse,
} from "@/lib/quran";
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
  const plan = todayPlan(state, today);
  const resumePage = state.last?.page ?? nextUnread(state, 1);
  const currentJuz = juzOfPage(resumePage);
  const read = state.khatma.read.length;
  const progress = juzProgress(state);
  const st = streak(state, today);
  const s = surahOfPage(resumePage);
  const firstVisit = !state.last && read === 0;

  return (
    <main className="safe-top mx-auto max-w-2xl px-5">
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

      <section aria-label="Progression de la khatma" className="mt-6 flex flex-col items-center">
        <Link href="/progres" className="block w-[min(78vw,300px)] rounded-full" aria-label="Voir ma progression">
          <Rosette progress={progress} current={currentJuz}>
            <span className="font-arabic text-[3.2rem] leading-none text-gold">{toArabicNumber(currentJuz)}</span>
            <span className="mt-1 text-[13px] text-muted-foreground">juz {currentJuz}</span>
          </Rosette>
        </Link>
        <p className="mt-4 max-w-xs text-center text-[15px] text-muted-foreground">
          {read === 0
            ? "Chaque page lue dore un peu la rosace. Un segment par juz."
            : `Khatma en cours : ${read} page${read > 1 ? "s" : ""} lue${read > 1 ? "s" : ""} sur ${TOTAL_PAGES}.`}
        </p>
      </section>

      {state.goal ? (
        <section className="mt-8 border-t border-line pt-6" aria-labelledby="today">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="today" className="font-serif text-[1.45rem]">
              Ton wird du jour
            </h2>
            <span className="text-[14px] text-muted-foreground">{plan.summary}</span>
          </div>
          <TodayProgress readToday={plan.readToday} target={plan.target} />
          {plan.late && (
            <p className="mt-2 text-[14px] text-muted-foreground">
              Cette khatma prend plus de temps que prévu. Aucun souci : on continue au même rythme.
            </p>
          )}
          <Link
            href={state.last?.key ? `/lire?v=${state.last.key}` : `/lire?p=${resumePage}`}
            className="mt-5 flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-lapis px-5 py-3 text-primary-foreground transition-[filter] hover:brightness-110 active:brightness-95"
          >
            <span>
              <span className="block text-[17px] font-medium">
                {firstVisit ? "Commencer la lecture" : "Reprendre la lecture"}
              </span>
              <span className="block text-[14px] opacity-80">
                {s.tr}, page {resumePage}
              </span>
            </span>
            <span className="font-quran text-2xl opacity-90" aria-hidden>
              {surah(s.id).ar}
            </span>
          </Link>
        </section>
      ) : (
        <section className="mt-8 border-t border-line pt-6" aria-labelledby="goal">
          <h2 id="goal" className="font-serif text-[1.45rem]">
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
      )}

      <section className="mt-8 border-t border-line pt-6" aria-labelledby="streak">
        <div className="flex items-baseline justify-between">
          <h2 id="streak" className="font-serif text-[1.45rem]">
            {st.days === 0 ? "Ta série commence aujourd’hui" : `${st.days} jour${st.days > 1 ? "s" : ""} de suite`}
          </h2>
        </div>
        <WeekDots state={state} today={today} graceDays={st.graceDays} />
        {st.graceDays.length > 0 && (
          <p className="mt-2 text-[14px] text-muted-foreground">
            Un jour manqué par semaine est pardonné : ta série continue.
          </p>
        )}
      </section>

      <VerseOfTheDay />
    </main>
  );
}

function TodayProgress({ readToday, target }: { readToday: number; target: number }) {
  const pct = target > 0 ? Math.min(1, readToday / target) : 1;
  const done = readToday >= target;
  return (
    <div className="mt-3">
      <div
        className="h-2 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={readToday}
        aria-label="Pages lues aujourd’hui"
      >
        <div
          className="h-full rounded-full bg-gold transition-[width] duration-500"
          style={{ width: `${pct * 100}%` }}
        />
      </div>
      <p className="mt-2 text-[15px] tabular-nums">
        {done && target > 0 ? (
          <>Accompli : {readToday} pages aujourd’hui. Tout ce que tu lis en plus avance ta khatma.</>
        ) : (
          <>
            {readToday} page{readToday > 1 ? "s" : ""} sur {target}
            <span className="text-muted-foreground">, encore {target - readToday} pour aujourd’hui</span>
          </>
        )}
      </p>
    </div>
  );
}

const DAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

function WeekDots({ state, today, graceDays }: { state: State; today: string; graceDays: string[] }) {
  const start = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <ol className="mt-4 grid grid-cols-7 gap-2" aria-label="Cette semaine">
      {days.map((d, i) => {
        const pages = state.log[d]?.length ?? 0;
        const isToday = d === today;
        const future = d > today;
        const grace = graceDays.includes(d);
        const label = fromDayKey(d).toLocaleDateString("fr-FR", { weekday: "long" });
        return (
          <li key={d} className="flex flex-col items-center gap-1.5">
            <span className={cn("text-[12px]", isToday ? "font-medium text-foreground" : "text-muted-foreground")}>
              {DAY_LETTERS[i]}
            </span>
            <span
              aria-label={`${label} : ${pages > 0 ? `${pages} pages` : grace ? "jour de grâce" : future ? "à venir" : "pas de lecture"}`}
              className={cn(
                "flex size-9 items-center justify-center rounded-full text-[12px] tabular-nums",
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
    <section className="mt-8 border-t border-line pt-6 pb-6" aria-labelledby="votd">
      <h2 id="votd" className="font-serif text-[1.45rem]">
        Le verset du jour
      </h2>
      {verse ? (
        <figure className="mt-4">
          <p dir="rtl" lang="ar" className="font-quran text-right text-[1.6rem] leading-[2.1] text-[var(--ink-verse)]">
            {verse.ar}
          </p>
          <blockquote className="mt-3 font-serif text-[18px] leading-[1.65]">{verse.fr}</blockquote>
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
