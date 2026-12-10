"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/app-shell";
import { DisplaySettings } from "@/components/reader/display-sheet";
import { Button } from "@/components/ui/button";
import { exportData, importData, useHydrated, useStore } from "@/lib/store";
import { disableReminder, enableReminder, reminderSupport, testReminder } from "@/lib/reminder";

export function SettingsView() {
  const hydrated = useHydrated();
  return (
    <main className="mx-auto max-w-2xl">
      <PageTitle title="Réglages" />
      <div className="space-y-10 px-5 pb-10">
        {hydrated && <ReminderSection />}
        <section className="border-t border-line pt-6" aria-labelledby="display">
          <h2 id="display" className="mb-4 font-serif text-[1.45rem]">
            Affichage
          </h2>
          {hydrated && <DisplaySettings />}
        </section>
        <InstallHelp />
        <OfflineDownload />
        <DataSection />
        <ScreenInfo />
        <section className="border-t border-line pt-6">
          <Link href="/a-propos" className="font-serif text-[1.2rem] text-lapis underline-offset-4 hover:underline">
            Sources, licences et code source
          </Link>
        </section>
      </div>
    </main>
  );
}

function ReminderSection() {
  const reminder = useStore((s) => s.reminder);
  const [time, setTime] = useState(reminder?.time ?? "20:00");
  const [busy, setBusy] = useState(false);
  const support = reminderSupport();

  const run = async (task: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await task();
      toast(done);
    } catch (e) {
      toast((e as Error).message || "Ça n’a pas marché. Réessaie.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="rappel" className="scroll-mt-6" aria-labelledby="reminder">
      <h2 id="reminder" className="font-serif text-[1.45rem]">
        Rappel quotidien
      </h2>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Une notification chaque jour à l’heure choisie, sauf si ton wird est déjà lu.
      </p>
      {support === "install" ? (
        <p className="mt-3 rounded-xl bg-secondary px-4 py-3 text-[15px]">
          Sur iPhone, les rappels ne marchent qu’avec Wird installée sur l’écran d’accueil : bouton Partager puis « Sur
          l’écran d’accueil », puis reviens ici depuis l’icône.
        </p>
      ) : support === "unsupported" ? (
        <p className="mt-3 rounded-xl bg-secondary px-4 py-3 text-[15px]">
          Ce navigateur ne permet pas les notifications.
        </p>
      ) : support === "denied" && !reminder ? (
        <p className="mt-3 rounded-xl bg-secondary px-4 py-3 text-[15px]">
          Les notifications sont bloquées pour Wird. Autorise-les dans les réglages du téléphone, puis reviens ici.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <label className="flex items-center justify-between gap-4">
            <span className="text-[15px]">Heure du rappel</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-11 rounded-xl border border-line bg-surface px-3 text-[16px] tabular-nums"
            />
          </label>
          {reminder ? (
            <>
              <p className="text-[15px]">
                Rappel actif à <span className="font-medium tabular-nums">{reminder.time.replace(":", " h ")}</span>.
              </p>
              <div className="flex flex-wrap gap-2">
                {time !== reminder.time && (
                  <Button
                    disabled={busy}
                    onClick={() => run(() => enableReminder(time), "Heure du rappel changée")}
                    className="h-11 rounded-xl"
                  >
                    Changer l’heure
                  </Button>
                )}
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => run(testReminder, "Notification d’essai envoyée")}
                  className="h-11 rounded-xl"
                >
                  M’envoyer un essai
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => run(disableReminder, "Rappel désactivé")}
                  className="h-11 rounded-xl"
                >
                  Désactiver
                </Button>
              </div>
            </>
          ) : (
            <Button
              disabled={busy || !time}
              onClick={() => run(() => enableReminder(time), "Rappel activé")}
              className="h-11 w-full rounded-xl text-[15px]"
            >
              Activer le rappel
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function InstallHelp() {
  return (
    <section className="border-t border-line pt-6" aria-labelledby="install">
      <h2 id="install" className="font-serif text-[1.45rem]">
        Installer Wird
      </h2>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Wird s’installe comme une application, sans store : elle s’ouvre en plein écran et fonctionne hors ligne.
      </p>
      <ul className="mt-3 space-y-2 text-[15px]">
        <li>
          <span className="font-medium">iPhone :</span> dans Safari, bouton Partager puis « Sur l’écran d’accueil ».
        </li>
        <li>
          <span className="font-medium">Android :</span> dans Chrome, menu ⋮ puis « Installer l’application ».
        </li>
      </ul>
    </section>
  );
}

function OfflineDownload() {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const supported = typeof navigator !== "undefined" && "serviceWorker" in navigator;

  const start = async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const worker = reg?.active;
    if (!worker) {
      toast("Le mode hors ligne sera prêt après un rechargement de la page.");
      return;
    }
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => {
      setProgress(e.data);
      if (e.data.done === e.data.total) toast("Le Coran est disponible hors ligne.");
    };
    setProgress({ done: 0, total: 604 });
    worker.postMessage({ type: "download-all" }, [channel.port2]);
  };

  return (
    <section className="border-t border-line pt-6" aria-labelledby="offline">
      <h2 id="offline" className="font-serif text-[1.45rem]">
        Lecture hors ligne
      </h2>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Les pages déjà ouvertes restent disponibles sans réseau. Tu peux aussi télécharger les 604 pages d’un coup
        (environ 7 Mo).
      </p>
      {progress && progress.done < progress.total ? (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-gold transition-[width]"
              style={{ width: `${(progress.done / progress.total) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-[14px] tabular-nums text-muted-foreground">
            {progress.done} pages sur {progress.total}
          </p>
        </div>
      ) : (
        <Button
          variant="outline"
          className="mt-4 h-11 rounded-xl px-4 text-[15px]"
          disabled={!supported || (progress?.done === progress?.total && !!progress)}
          onClick={start}
        >
          {progress ? "Coran téléchargé" : "Télécharger tout le Coran"}
        </Button>
      )}
    </section>
  );
}

function DataSection() {
  const input = useRef<HTMLInputElement>(null);
  const download = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wird-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="border-t border-line pt-6" aria-labelledby="data">
      <h2 id="data" className="font-serif text-[1.45rem]">
        Tes données
      </h2>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Ta progression reste sur cet appareil, sans compte. Exporte-la pour la transférer sur un autre téléphone.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" className="h-11 rounded-xl px-4 text-[15px]" onClick={download}>
          Exporter ma progression
        </Button>
        <Button variant="outline" className="h-11 rounded-xl px-4 text-[15px]" onClick={() => input.current?.click()}>
          Importer un fichier
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              importData(await file.text());
              toast("Progression importée");
            } catch (err) {
              toast((err as Error).message || "Fichier illisible");
            }
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}

/** Screen measurements, to tune layouts for devices we cannot test (iPhone Duo, foldables). */
function ScreenInfo() {
  const [info, setInfo] = useState<string | null>(null);
  const measure = () => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    const px = (v: string) => Math.round(parseFloat(v));
    const root = document.documentElement.dataset;
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInfo(
      [
        `Fenêtre ${window.innerWidth} × ${window.innerHeight}, écran ${screen.width} × ${screen.height}`,
        `Marges système : haut ${px(cs.paddingTop)}, droite ${px(cs.paddingRight)}, bas ${px(cs.paddingBottom)}, gauche ${px(cs.paddingLeft)}`,
        `${standalone ? "App installée" : "Navigateur"}, commandes ${"rail" in root ? "à droite" : "en bas"}`,
      ].join("\n"),
    );
    probe.remove();
  };
  return (
    <section className="border-t border-line pt-6" aria-labelledby="screen">
      <h2 id="screen" className="font-serif text-[1.45rem]">
        Écran
      </h2>
      <p className="mt-2 text-[15px] text-muted-foreground">
        Mesures de ton écran, utiles pour adapter Wird à un appareil particulier.
      </p>
      {info ? (
        <p className="mt-3 text-[14px] leading-relaxed whitespace-pre-line tabular-nums">{info}</p>
      ) : (
        <Button variant="outline" className="mt-3" onClick={measure}>
          Afficher les mesures
        </Button>
      )}
    </section>
  );
}
