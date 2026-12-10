import { addDays, dayKey, daysBetween, weekStart } from "./dates";
import { juzList, juzPages, TOTAL_PAGES } from "./quran";
import type { Goal, State } from "./store";

/**
 * A page counts as read when the reader turns past it (or scrolls on to the
 * next page). Pages flipped past faster than this are not counted.
 */
export const MIN_SECONDS_ON_PAGE = 3;
/** The last page has nothing to turn to: it counts after this long on screen. */
export const LAST_PAGE_SECONDS = 20;

export function pagesOn(state: State, day: string): number {
  return state.log[day]?.length ?? 0;
}

/**
 * Consecutive days with at least one page read. One missed day per 7 is
 * forgiven (a "jour de grâce") so a single slip does not erase a long habit.
 * Today only counts once something has been read; it never breaks the streak.
 */
export function streak(state: State, today = dayKey()): { days: number; graceDays: string[] } {
  let days = 0;
  const graceDays: string[] = [];
  let lastGraceAt = -Infinity;
  let cursor = pagesOn(state, today) > 0 ? today : addDays(today, -1);
  let i = 0;
  for (;;) {
    if (pagesOn(state, cursor) > 0) {
      days++;
    } else {
      const before = addDays(cursor, -1);
      const canForgive = i - lastGraceAt >= 7 && pagesOn(state, before) > 0;
      if (!canForgive) break;
      graceDays.push(cursor);
      lastGraceAt = i;
    }
    cursor = addDays(cursor, -1);
    i++;
    if (i > 3660) break;
  }
  return { days, graceDays };
}

export type Plan = {
  target: number;
  readToday: number;
  /** Short sentence describing the plan. */
  summary: string;
  late: boolean;
};

export function todayPlan(state: State, today = dayKey()): Plan {
  const goal: Goal = state.goal ?? { kind: "daily", pages: 5 };
  const readToday = pagesOn(state, today);
  if (goal.kind === "daily") {
    return { target: goal.pages, readToday, summary: `${goal.pages} pages par jour`, late: false };
  }
  if (goal.kind === "weekly") {
    const start = weekStart(today);
    let before = 0;
    for (let d = start; d < today; d = addDays(d, 1)) before += pagesOn(state, d);
    const daysLeft = 7 - daysBetween(start, today);
    const target = Math.max(0, Math.ceil((goal.pages - before) / daysLeft));
    return { target, readToday, summary: `${goal.pages} pages par semaine`, late: false };
  }
  // Khatma in N days: spread what is left evenly over the days left.
  const todayInKhatma = (state.log[today] ?? []).filter((p) => state.khatma.read.includes(p)).length;
  const remainingAtDawn = TOTAL_PAGES - (state.khatma.read.length - todayInKhatma);
  const elapsed = daysBetween(state.khatma.start, today);
  const daysLeft = goal.days - elapsed;
  const late = daysLeft <= 0;
  const target = late ? Math.ceil(TOTAL_PAGES / goal.days) : Math.ceil(remainingAtDawn / daysLeft);
  return {
    target: Math.min(target, remainingAtDawn),
    readToday,
    summary: `Khatma en ${goal.days} jours`,
    late,
  };
}

export type Wird = {
  /** First and last page of today's portion. */
  from: number;
  to: number;
  target: number;
  readToday: number;
  done: boolean;
  /** Minutes left at the reader's pace. */
  minutesLeft: number;
};

/** Today's portion: `target` pages from where the khatma stood this morning. */
export function todayWird(state: State, today = dayKey()): Wird {
  const plan = todayPlan(state, today);
  const from = state.wirdDay?.day === today ? state.wirdDay.from : state.cursor;
  const to = Math.min(TOTAL_PAGES, from + Math.max(plan.target, 1) - 1);
  const left = Math.max(0, plan.target - plan.readToday);
  return {
    from,
    to,
    target: plan.target,
    readToday: plan.readToday,
    done: plan.readToday >= plan.target,
    minutesLeft: Math.max(1, Math.round((left * state.pace) / 60)),
  };
}

export function juzProgress(state: State): number[] {
  const read = new Set(state.khatma.read);
  return juzList.map((z) => {
    const [a, b] = juzPages(z.n);
    let count = 0;
    for (let p = a; p <= b; p++) if (read.has(p)) count++;
    return count / (b - a + 1);
  });
}

/** First page of the khatma not read yet, starting from `from`. */
export function nextUnread(state: State, from = 1): number {
  const read = new Set(state.khatma.read);
  for (let i = 0; i < TOTAL_PAGES; i++) {
    const p = ((from - 1 + i) % TOTAL_PAGES) + 1;
    if (!read.has(p)) return p;
  }
  return from;
}

/** Juz numbers just completed by reading `page`. */
export function completedJuzWith(state: State, page: number): number | null {
  const read = new Set(state.khatma.read);
  for (const z of juzList) {
    const [a, b] = juzPages(z.n);
    if (page < a || page > b) continue;
    for (let p = a; p <= b; p++) if (!read.has(p)) return null;
    return z.n;
  }
  return null;
}

export function lastDays(state: State, count: number, today = dayKey()): { day: string; pages: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(today, i - count + 1);
    return { day, pages: pagesOn(state, day) };
  });
}

export function totals(state: State) {
  const days = Object.values(state.log).filter((p) => p.length > 0);
  return {
    activeDays: days.length,
    pages: days.reduce((n, p) => n + p.length, 0),
    khatmas: state.khatma.completed.length,
  };
}
