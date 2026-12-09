"use client";

import { useEffect } from "react";
import { useRail } from "@/lib/rail";
import { useStore } from "@/lib/store";

/** Also in the inline script of app/layout.tsx. */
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
      // The tag is created by the inline script, not by React.
      const current = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (current?.content === COLORS[resolved]) return;
      // An iOS home-screen app only reads the status bar color when it loads, whatever
      // happens to the tag afterwards: reload (the reader keeps its page in the URL).
      if (current && (navigator as Navigator & { standalone?: boolean }).standalone === true) {
        window.location.reload();
        return;
      }
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = COLORS[resolved];
      document.head.appendChild(meta);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return null;
}
