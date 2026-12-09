"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";

const COLORS = { velin: "#ece9e0", sepia: "#e8dcc4", nuit: "#121826" } as const;

/** Keeps <html data-theme> and the browser chrome color in step with the setting. */
export function ThemeSync() {
  const theme = useStore((s) => s.settings.theme);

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
