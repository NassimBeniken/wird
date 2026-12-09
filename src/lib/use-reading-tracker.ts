"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { completedJuzWith, MIN_SECONDS_ON_PAGE, todayPlan } from "./progress";
import { getState, markPageRead } from "./store";

/**
 * Counts a page as read once it has stayed on screen long enough
 * (MIN_SECONDS_ON_PAGE per page, while the app is in the foreground).
 * With two pages visible, the second one needs twice the time.
 */
export function useReadingTracker(pages: number[], onKhatmaDone: () => void) {
  const key = pages.join(",");
  const done = useRef(onKhatmaDone);
  useEffect(() => {
    done.current = onKhatmaDone;
  });

  useEffect(() => {
    if (!key) return;
    const list = key.split(",").map(Number);
    let seconds = 0;
    let marked = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      seconds++;
      while (marked < list.length && seconds >= MIN_SECONDS_ON_PAGE * (marked + 1)) {
        record(list[marked], () => done.current());
        marked++;
      }
      if (marked >= list.length) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [key]);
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
