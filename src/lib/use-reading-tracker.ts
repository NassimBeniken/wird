"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { completedJuzWith, LAST_PAGE_SECONDS, MIN_SECONDS_ON_PAGE, todayWird } from "./progress";
import { TOTAL_PAGES } from "./quran";
import { reminderDoneToday } from "./reminder";
import { getState, markPageRead, recordPace, setCursor } from "./store";

export type TurnEvents = {
  onKhatmaDone: () => void;
  onWirdDone: () => void;
};

/**
 * Counts pages the way a book is read: a page is read once the reader turns
 * past it to the next one (or scrolls on to it in continuous reading).
 * Jumping elsewhere, going back, or flipping through in a hurry counts nothing.
 * The last page of the Quran, with nothing to turn to, counts after a while.
 */
export function usePageTurns(pages: number[], events: TurnEvents) {
  const key = pages.join(",");
  const handlers = useRef(events);
  const shown = useRef<{ pages: number[]; since: number } | null>(null);
  const offeredCursor = useRef(false);
  useEffect(() => {
    handlers.current = events;
  });

  useEffect(() => {
    const now = Date.now();
    const list = key.split(",").map(Number);
    const before = shown.current;
    shown.current = { pages: list, since: now };
    if (before) {
      const forward = list[0] === before.pages[before.pages.length - 1] + 1;
      const seconds = (now - before.since) / 1000;
      if (forward && seconds >= MIN_SECONDS_ON_PAGE * before.pages.length) {
        countPages(before.pages, seconds, handlers.current, offeredCursor);
      }
    }
    if (!list.includes(TOTAL_PAGES)) return;
    const id = window.setTimeout(
      () => countPages([TOTAL_PAGES], LAST_PAGE_SECONDS, handlers.current, offeredCursor),
      LAST_PAGE_SECONDS * 1000,
    );
    return () => window.clearTimeout(id);
  }, [key]);
}

function countPages(pages: number[], seconds: number, events: TurnEvents, offeredCursor: { current: boolean }) {
  const wasDone = todayWird(getState()).done;
  let khatmaDone = false;
  let counted = 0;
  for (const page of pages) {
    const cursor = getState().cursor;
    const result = markPageRead(page);
    if (!result) continue;
    counted++;
    if (result.khatmaDone) khatmaDone = true;
    const juz = result.newInKhatma && !result.khatmaDone ? completedJuzWith(getState(), page) : null;
    if (juz) toast(`Juz ${juz} terminé`, { description: "Qu’Allah te le facilite jusqu’au bout." });
    // Reading somewhere else than the khatma: offer once to carry on from here.
    if (!result.onCursor && !offeredCursor.current && Math.abs(page - cursor) > 2) {
      offeredCursor.current = true;
      toast(`Ta khatma reprendra page ${cursor}`, {
        description: "Les pages lues ici comptent quand même pour aujourd’hui.",
        action: { label: "Reprendre plutôt ici", onClick: () => setCursor((page % TOTAL_PAGES) + 1) },
        duration: 8000,
      });
    }
  }
  if (counted === 0) return;
  recordPace(seconds / pages.length);
  if (khatmaDone) {
    events.onKhatmaDone();
    return;
  }
  const now = todayWird(getState());
  if (!wasDone && now.done && now.target > 0) {
    events.onWirdDone();
    reminderDoneToday();
  }
}
