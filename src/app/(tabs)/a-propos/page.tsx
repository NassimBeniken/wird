import type { Metadata } from "next";
import { PageTitle } from "@/components/app-shell";
import { meta } from "@/lib/quran";

export const metadata: Metadata = { title: "Sources et licences" };

const REPO = "https://github.com/NassimBeniken/wird";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-2xl">
      <PageTitle title="Sources" />
      <div className="space-y-8 px-5 pb-12 font-serif text-[17px] leading-[1.65]">
        <p>
          Wird est un projet libre. Le texte du Coran n’y est jamais modifié : il est affiché tel que publié par ses
          sources, mot pour mot.
        </p>

        <Source title="Texte arabe et mise en page">
          Texte « KFGQPC Hafs » et mise en page du mushaf de Médine (604 pages, 15 lignes), via l’API de{" "}
          <A href="https://quran.foundation">Quran Foundation</A> (Quran.com).
        </Source>

        <Source title="Police coranique">
          KFGQPC HAFS Uthmanic Script, © Complexe du Roi Fahd pour l’impression du Noble Coran (
          <A href="https://fonts.qurancomplex.gov.sa">fonts.qurancomplex.gov.sa</A>). Utilisée et redistribuée sans
          modification, conformément à sa licence.
        </Source>

        <Source title="Traduction française">
          Muhammad Hamidullah, via Quran.com. Les notes de bas de page de l’édition ne sont pas reprises.
        </Source>

        <Source title="Phonétique">Translittération en caractères latins, via Quran.com.</Source>

        <Source title="Intégrité du texte">
          {meta.verses} versets, {meta.words} mots. Empreinte SHA-256 du texte arabe :{" "}
          <code className="font-sans text-[13px] break-all text-muted-foreground">{meta.checksum}</code>. Le test{" "}
          <code className="font-sans text-[14px]">npm test</code> la vérifie à chaque modification.
        </Source>

        <Source title="Code source">
          Le code est sous licence MIT : n’hésite pas à l’adapter. <A href={REPO}>Voir le dépôt GitHub</A>.
        </Source>
      </div>
    </main>
  );
}

function Source({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-sans text-[15px] font-medium text-muted-foreground">{title}</h2>
      <p className="mt-1">{children}</p>
    </section>
  );
}

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="text-lapis underline underline-offset-4" target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
