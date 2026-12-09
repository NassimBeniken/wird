"use client";

import { useSyncExternalStore } from "react";
import { useStore, type ControlsPref } from "./store";

/**
 * Screens where controls belong in a strip on the right, as Apple asks for on
 * iPhone Duo: the outer display (wide for a phone, but under ~560 px) and any
 * touch screen held in landscape (Duo unfolded, foldables, phones on their side).
 * The unfolded Duo held upright keeps bars at the top and bottom, as Apple does.
 * Kept in sync with the inline script in app/layout.tsx.
 */
export const RAIL_QUERY =
  "(pointer: coarse) and (min-aspect-ratio: 3/5) and (max-width: 559px), (pointer: coarse) and (min-aspect-ratio: 1/1) and (max-width: 1000px)";

export function railFor(pref: ControlsPref, matches: boolean): boolean {
  return pref === "side" || (pref === "auto" && matches);
}

function subscribe(onChange: () => void) {
  const media = matchMedia(RAIL_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useRail(): boolean {
  const pref = useStore((s) => s.settings.controls);
  const matches = useSyncExternalStore(
    subscribe,
    () => matchMedia(RAIL_QUERY).matches,
    () => false,
  );
  return railFor(pref, matches);
}
