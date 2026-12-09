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
  // No appleWebApp here: Next would always add a "default" status bar style, and
  // on iPhone Duo it must be black-translucent (see themeScript and the <head> below).
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ece9e0" },
    { media: "(prefers-color-scheme: dark)", color: "#121826" },
  ],
};

// Applies the saved theme and control placement (see lib/rail.ts) before first paint to avoid a flash.
// On iPhone Duo (home-screen app, phone-sized screen with Duo proportions), the status bar
// is black-translucent: only then may the app draw in the status strip on the right, where
// the control strip goes. iOS then writes the clock in white, so that strip is dark (globals.css).
const themeScript = `(function(){try{var s=JSON.parse(localStorage.getItem('wird:v1')||'{}');var t=(s.settings&&s.settings.theme)||'auto';if(t==='auto'){t=matchMedia('(prefers-color-scheme: dark)').matches?'nuit':'velin'}document.documentElement.dataset.theme=t;var c=(s.settings&&s.settings.controls)||'auto';if(c==='side'||(c==='auto'&&matchMedia('(pointer: coarse) and (min-aspect-ratio: 3/5) and (max-width: 559px), (pointer: coarse) and (min-aspect-ratio: 1/1) and (max-width: 1000px)').matches))document.documentElement.dataset.rail=''}catch(e){}var a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height),duo=navigator.standalone===true&&a>=420&&a<700&&a/b>=0.6,m=document.createElement('meta');m.name='apple-mobile-web-app-status-bar-style';m.content=duo?'black-translucent':'default';document.head.appendChild(m);if(duo)document.documentElement.dataset.duo=''})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${alegreya.variable} ${alegreyaSans.variable} ${amiri.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Wird" />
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
