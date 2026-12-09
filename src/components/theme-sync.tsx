"use client";

import { useEffect } from "react";
import { useRail } from "@/lib/rail";
import { useStore } from "@/lib/store";

const COLORS = { velin: "#ece9e0", sepia: "#e8dcc4", nuit: "#121826" } as const;

/** Keeps <html data-theme>, <html data-rail> and the browser chrome color in step with the settings. */
export function ThemeSync() {
  const theme = useStore((s) => s.settings.theme);
  const rail = useRail();

  useEffect(() => {
    if (rail) document.documentElement.dataset.rail = "";
    else delete document.documentElement.dataset.rail;
  }, [rail]);

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = theme === "auto" ? (media.matches ? "nuit" : "velin") : theme;
      document.documentElement.dataset.theme = resolved;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", COLORS[resolved]));
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return null;
}
