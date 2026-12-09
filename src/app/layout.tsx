import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans, Amiri } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorker } from "@/components/service-worker";
import { ThemeSync } from "@/components/theme-sync";
import "./globals.css";

const alegreya = Alegreya({
  variable: "--font-alegreya",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
});

const alegreyaSans = Alegreya_Sans({
  variable: "--font-alegreya-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  style: ["normal", "italic"],
});

const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: { default: "Wird", template: "%s · Wird" },
  description:
    "Lire le Coran chaque jour : mushaf de Médine, traduction française, phonétique et objectifs de lecture.",
  applicationName: "Wird",
  // "default" keeps the status bar in the theme color (theme-color, kept in sync by ThemeSync).
  // On iPhone Duo, iOS keeps the status strip on the right for itself whatever the style.
  appleWebApp: { capable: true, title: "Wird", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // No themeColor here: the <meta name="theme-color"> is created by themeScript and
  // replaced by ThemeSync, so the status bar follows the theme chosen in the app.
};

// Applies the saved theme and control placement (see lib/rail.ts) before first paint to avoid a flash.
const themeScript = `(function(){try{var s=JSON.parse(localStorage.getItem('wird:v1')||'{}');var t=(s.settings&&s.settings.theme)||'auto';if(t==='auto'){t=matchMedia('(prefers-color-scheme: dark)').matches?'nuit':'velin'}document.documentElement.dataset.theme=t;var m=document.createElement('meta');m.name='theme-color';m.content={velin:'#ece9e0',sepia:'#e8dcc4',nuit:'#121826'}[t];document.head.appendChild(m);var c=(s.settings&&s.settings.controls)||'auto';if(c==='side'||(c==='auto'&&matchMedia('(pointer: coarse) and (min-aspect-ratio: 1/1) and (max-width: 1000px)').matches))document.documentElement.dataset.rail=''}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${alegreya.variable} ${alegreyaSans.variable} ${amiri.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preload" href="/fonts/UthmanicHafs1Ver18.ttf" as="font" type="font/ttf" crossOrigin="" />
      </head>
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" />
        <ThemeSync />
        <ServiceWorker />
      </body>
    </html>
  );
}
