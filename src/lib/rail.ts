"use client";

import { useSyncExternalStore } from "react";
import { useStore, type ControlsPref } from "./store";

/**
 * Screens where controls belong in a strip on the right, as Apple asks for on
 * iPhone Duo: touch screens held in landscape (Duo unfolded, foldables, phones on
 * their side). The folded Duo keeps the bottom bar: iOS keeps the status strip on
 * its right for itself, and web apps only get a 382 × 678 pt window there.
 * Kept in sync with the inline script in app/layout.tsx.
 */
export const RAIL_QUERY = "(pointer: coarse) and (min-aspect-ratio: 1/1) and (max-width: 1000px)";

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
