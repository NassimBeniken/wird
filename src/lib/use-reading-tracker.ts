"use client";

import { useEffect, useRef, useState } from "react";
import { dayKey } from "./dates";
import { toast } from "sonner";
import { completedJuzWith, MIN_SECONDS_ON_PAGE, todayPlan } from "./progress";
import { getState, markPageRead } from "./store";

/**
 * Counts a page as read once it has stayed on screen long enough
 * (MIN_SECONDS_ON_PAGE per page, while the app is in the foreground).
 * With two pages visible, they are counted one after the other.
 * Pages already counted today are skipped.
 *
 * Returns how far the page being read is from being counted (0 to 1),
 * or 1 when every page on screen is already counted.
 */
export function useReadingTracker(pages: number[], onKhatmaDone: () => void): number {
  const key = pages.join(",");
  const done = useRef(onKhatmaDone);
  const [progress, setProgress] = useState<{ key: string; value: number }>({ key: "", value: 0 });
  useEffect(() => {
    done.current = onKhatmaDone;
  });

  useEffect(() => {
    if (!key) return;
    const today = dayKey();
    const counted = getState().log[today] ?? [];
    const list = key
      .split(",")
      .map(Number)
      .filter((p) => !counted.includes(p));
    if (list.length === 0) return;
    let seconds = 0;
    let marked = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      seconds++;
      while (marked < list.length && seconds >= MIN_SECONDS_ON_PAGE * (marked + 1)) {
        record(list[marked], () => done.current());
        marked++;
      }
      const value = marked >= list.length ? 1 : (seconds - marked * MIN_SECONDS_ON_PAGE) / MIN_SECONDS_ON_PAGE;
      setProgress({ key, value });
      if (marked >= list.length) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [key]);

  if (progress.key === key) return progress.value;
  // Not started yet for these pages: full if they are all counted already.
  const counted = getState().log[dayKey()] ?? [];
  return pages.length > 0 && pages.every((p) => counted.includes(p)) ? 1 : 0;
}

function record(page: number, onKhatmaDone: () => void) {
  const before = todayPlan(getState());
  const result = markPageRead(page);
  if (!result) return;
  if (result.khatmaDone) {
    onKhatmaDone();
    return;
  }
  const state = getState();
  const juz = result.newInKhatma ? completedJuzWith(state, page) : null;
  if (juz) {
    toast(`Juz ${juz} terminé`, { description: "Qu’Allah te le facilite jusqu’au bout." });
  }
  const after = todayPlan(state);
  if (before.readToday < before.target && after.readToday >= after.target && after.target > 0) {
    toast("Wird du jour accompli", { description: `${after.readToday} pages lues aujourd’hui.` });
  }
}
