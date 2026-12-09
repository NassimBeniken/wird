"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/app-shell";
import { loadVerse, surah, type Verse } from "@/lib/quran";
import { toggleBookmark, useHydrated, useStore, type Bookmark } from "@/lib/store";

export function Bookmarks() {
  const hydrated = useHydrated();
  const bookmarks = useStore((s) => s.bookmarks);
  return (
    <main className="mx-auto max-w-2xl">
      <PageTitle title="Signets" />
      {hydrated && bookmarks.length === 0 && (
        <div className="px-5 py-6">
          <p className="font-serif text-[19px]">Aucun signet pour l’instant.</p>
          <p className="mt-2 max-w-md text-[15px] text-muted-foreground">
            Pendant la lecture, touche un verset puis « Ajouter aux signets » pour le retrouver ici.
          </p>
          <Link href="/lire" className="mt-4 inline-block text-[15px] text-lapis underline-offset-4 hover:underline">
            Ouvrir le mushaf
          </Link>
        </div>
      )}
      <ul className="divide-y divide-line px-5 pb-6">
        {hydrated && bookmarks.map((b) => <BookmarkRow key={b.key} bookmark={b} />)}
      </ul>
    </main>
  );
}

function BookmarkRow({ bookmark }: { bookmark: Bookmark }) {
  const [verse, setVerse] = useState<Verse | null>(null);
  useEffect(() => {
    let alive = true;
    loadVerse(bookmark.key).then((v) => alive && setVerse(v ?? null));
    return () => {
      alive = false;
    };
  }, [bookmark.key]);
  const s = surah(Number(bookmark.key.split(":")[0]));
  const date = new Date(bookmark.at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  return (
    <li className="flex items-start gap-2 py-4">
      <Link href={`/lire?v=${bookmark.key}&m=lecture`} className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-serif text-[18px]">
            {s.tr} {bookmark.key}
          </span>
          <span className="shrink-0 text-[13px] text-muted-foreground">{date}</span>
        </p>
        <p dir="rtl" lang="ar" className="font-quran mt-2 line-clamp-2 text-right text-[1.3rem] leading-[2]">
          {verse?.ar ?? " "}
        </p>
        <p className="mt-1 line-clamp-2 font-serif text-[16px] text-muted-foreground">{verse?.fr ?? " "}</p>
      </Link>
      <button
        type="button"
        className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
        aria-label={`Retirer ${s.tr} ${bookmark.key} des signets`}
        onClick={() => {
          toggleBookmark(bookmark.key, bookmark.page);
          toast("Signet retiré", {
            action: { label: "Annuler", onClick: () => toggleBookmark(bookmark.key, bookmark.page) },
          });
        }}
      >
        <X className="size-[18px]" />
      </button>
    </li>
  );
}
