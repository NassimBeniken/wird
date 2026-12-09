import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wird, lire le Coran chaque jour",
    short_name: "Wird",
    description: "Mushaf de Médine, traduction française, phonétique et objectifs de lecture.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ece9e0",
    theme_color: "#ece9e0",
    lang: "fr",
    dir: "ltr",
    categories: ["books", "education", "lifestyle"],
    icons: [
      { src: "/pwa/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Reprendre la lecture", url: "/lire" },
      { name: "Sourates", url: "/sourates" },
    ],
  };
}
