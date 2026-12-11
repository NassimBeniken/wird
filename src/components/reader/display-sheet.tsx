"use client";

import { MUSHAF_FLOW_FROM, MUSHAF_SCALE, TEXT_SCALE } from "@/lib/pinch";
import { LayerChip, Segmented } from "@/components/segmented";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { changeReciter, RECITERS } from "@/lib/audio";
import { updateSettings, useStore, type ControlsPref, type SpreadKind, type SpreadPref, type Theme } from "@/lib/store";

export function DisplaySheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-xl overflow-y-auto rounded-t-3xl safe-bottom">
        <SheetHeader className="px-5 pt-5 pb-0">
          <SheetTitle className="font-serif text-xl">Affichage</SheetTitle>
        </SheetHeader>
        <DisplaySettings className="px-5 pb-6" />
      </SheetContent>
    </Sheet>
  );
}

export function DisplaySettings({ className }: { className?: string }) {
  const settings = useStore((s) => s.settings);
  const { layers } = settings;
  const toggle = (k: keyof typeof layers) => {
    const next = { ...layers, [k]: !layers[k] };
    if (!next.ar && !next.tr && !next.fr) return;
    updateSettings({ layers: next });
  };

  return (
    <div className={cn("space-y-6", className)}>
      <Field
        label="Texte affiché"
        hint="Pour les pages en texte et la lecture continue. Le mushaf reste en arabe ; touchez un verset pour sa traduction."
      >
        <div className="flex gap-2">
          <LayerChip active={layers.ar} onToggle={() => toggle("ar")}>
            Arabe
          </LayerChip>
          <LayerChip active={layers.tr} onToggle={() => toggle("tr")}>
            Phonétique
          </LayerChip>
          <LayerChip active={layers.fr} onToggle={() => toggle("fr")}>
            Français
          </LayerChip>
        </div>
      </Field>

      <Field
        label={`Taille du texte : ${Math.round(settings.arabicScale * 100)} %`}
        hint="Pour les pages en texte et la lecture continue. Tu peux aussi pincer le texte avec deux doigts."
      >
        <Slider
          min={TEXT_SCALE.min}
          max={TEXT_SCALE.max}
          step={0.05}
          value={[settings.arabicScale]}
          onValueChange={(v) => updateSettings({ arabicScale: Array.isArray(v) ? v[0] : v })}
          aria-label="Taille du texte"
          className="py-3"
        />
      </Field>

      <Field
        label={
          settings.mushafScale < MUSHAF_FLOW_FROM
            ? "Taille du mushaf : page d’origine"
            : `Taille du mushaf : ${Math.round(settings.mushafScale * 100)} %`
        }
        hint="Agrandi, le mushaf garde son écriture mais ses lignes se recoupent pour tenir dans l’écran. Pince la page avec deux doigts pour l’agrandir, dans l’autre sens pour retrouver la page d’origine."
      >
        <Slider
          min={MUSHAF_SCALE.min}
          max={MUSHAF_SCALE.max}
          step={0.05}
          value={[settings.mushafScale]}
          onValueChange={(v) => {
            const value = Array.isArray(v) ? v[0] : v;
            updateSettings({ mushafScale: value < MUSHAF_FLOW_FROM ? 1 : value });
          }}
          aria-label="Taille du mushaf"
          className="py-3"
        />
      </Field>

      <Field
        label="Récitateur"
        hint="Le bouton casque du lecteur récite à partir de la page affichée, ou du verset touché."
      >
        <div role="radiogroup" aria-label="Récitateur" className="grid grid-cols-2 gap-2">
          {RECITERS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={settings.reciter === r.id}
              onClick={() => {
                updateSettings({ reciter: r.id });
                changeReciter(r.id);
              }}
              className={cn(
                "min-h-10 rounded-xl border px-3 py-2 text-left text-[14px] leading-tight transition-colors duration-150",
                settings.reciter === r.id
                  ? "border-lapis bg-lapis-soft text-lapis"
                  : "border-line text-muted-foreground hover:text-foreground",
              )}
            >
              {r.name}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Thème">
        <Segmented<Theme>
          label="Thème"
          value={settings.theme}
          onChange={changeTheme}
          options={[
            { value: "auto", label: "Auto" },
            { value: "velin", label: "Vélin" },
            { value: "sepia", label: "Sépia" },
            { value: "nuit", label: "Nuit" },
          ]}
        />
      </Field>

      <Field
        label="Commandes"
        hint="À droite, les boutons sont dans une bande verticale, à portée du pouce, comme dans les apps faites pour l’iPhone Duo. En automatique, Wird les met à droite quand un écran tactile est tenu à l’horizontale, comme l’iPhone Duo déplié."
      >
        <Segmented<ControlsPref>
          label="Commandes"
          value={settings.controls}
          onChange={(controls) => updateSettings({ controls })}
          options={[
            { value: "auto", label: "Auto" },
            { value: "bottom", label: "En bas" },
            { value: "side", label: "À droite" },
          ]}
        />
      </Field>

      <Field
        label="Double page"
        hint="En automatique, Wird ouvre le mushaf en double page sur les écrans larges et les pliables ouverts."
      >
        <Segmented<SpreadPref>
          label="Double page"
          value={settings.spread}
          onChange={(spread) => updateSettings({ spread })}
          options={[
            { value: "auto", label: "Auto" },
            { value: "single", label: "Une page" },
            { value: "double", label: "Deux pages" },
          ]}
        />
      </Field>

      <Field label="En double page, afficher">
        <Segmented<SpreadKind>
          label="Contenu de la double page"
          value={settings.spreadKind}
          onChange={(spreadKind) => updateSettings({ spreadKind })}
          options={[
            { value: "pages", label: "Deux pages" },
            { value: "traduction", label: "Page et traduction" },
          ]}
        />
      </Field>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[15px] font-medium">{label}</p>
      {children}
      {hint && <p className="mt-2 text-[13px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * An iOS home-screen app only reads the status bar color when it loads, so a theme
 * chosen by the user reloads it there (the reader keeps its page in the URL).
 * Only here, on the user's choice: never from an effect, which could loop.
 */
function changeTheme(theme: Theme) {
  updateSettings({ theme });
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) {
    window.setTimeout(() => window.location.reload(), 150);
  }
}
