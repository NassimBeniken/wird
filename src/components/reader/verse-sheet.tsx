"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { phonetic } from "@/lib/phonetic";
import { loadVerse, pageOfVerse, surah, type Verse } from "@/lib/quran";
import { toggleBookmark, useStore } from "@/lib/store";

export function VerseSheet({
  verseKey,
  onClose,
  extraAction,
}: {
  verseKey: string | null;
  onClose: () => void;
  extraAction?: React.ReactNode;
}) {
  const [verse, setVerse] = useState<Verse | null>(null);
  const bookmarked = useStore((s) => (verseKey ? s.bookmarks.some((b) => b.key === verseKey) : false));

  useEffect(() => {
    if (!verseKey) return;
    let alive = true;
    loadVerse(verseKey).then((v) => alive && setVerse(v ?? null));
    return () => {
      alive = false;
    };
  }, [verseKey]);

  const shown = verse && verse.k === verseKey ? verse : null;
  const s = verseKey ? surah(Number(verseKey.split(":")[0])) : null;
  const reference = s && verseKey ? `${s.tr} ${verseKey}` : "";

  const copy = async () => {
    if (!shown) return;
    const text = `${shown.ar}\n\n${shown.fr}\n\n${reference}`;
    try {
      await navigator.clipboard.writeText(text);
      toast("Verset copié");
    } catch {
      toast("Copie impossible sur ce navigateur");
    }
  };

  const share = async () => {
    if (!shown) return;
    const text = `${shown.ar}\n\n${shown.fr}\n\n${reference}`;
    if (navigator.share) {
      await navigator.share({ text }).catch(() => {});
    } else {
      await copy();
    }
  };

  return (
    <Sheet open={!!verseKey} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[80dvh] max-w-xl overflow-y-auto rounded-t-3xl safe-bottom">
        <SheetHeader className="px-5 pt-5 pb-0">
          <SheetTitle className="font-serif text-xl">
            {s?.tr}, verset {verseKey?.split(":")[1]}
          </SheetTitle>
          <SheetDescription>
            {s?.fr}, page {verseKey ? pageOfVerse(verseKey) : ""}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-5">
          {shown ? (
            <>
              <p
                dir="rtl"
                lang="ar"
                className="font-quran text-right text-[1.65rem] leading-[2.1] text-[var(--ink-verse)]"
              >
                {shown.ar}
              </p>
              <p className="text-[16px] text-muted-foreground italic">{phonetic(shown.ar)}</p>
              <p className="font-serif text-[18px] leading-[1.65]">{shown.fr}</p>
            </>
          ) : (
            <div className="h-40" aria-busy />
          )}
        </div>
        <div className="flex flex-wrap gap-2 px-5 pt-2 pb-6">
          <Button
            variant={bookmarked ? "secondary" : "default"}
            className="h-11 flex-1 rounded-xl text-[15px]"
            onClick={() => {
              if (!verseKey) return;
              toggleBookmark(verseKey, pageOfVerse(verseKey));
              toast(bookmarked ? "Retiré des signets" : "Ajouté aux signets");
            }}
          >
            {bookmarked ? <BookmarkCheck /> : <Bookmark />}
            {bookmarked ? "Dans tes signets" : "Ajouter aux signets"}
          </Button>
          <Button
            variant="outline"
            className="h-11 rounded-xl px-4 text-[15px]"
            onClick={copy}
            aria-label="Copier le verset"
          >
            <Copy />
          </Button>
          <Button
            variant="outline"
            className="h-11 rounded-xl px-4 text-[15px]"
            onClick={share}
            aria-label="Partager le verset"
          >
            <Share2 />
          </Button>
          {extraAction}
        </div>
      </SheetContent>
    </Sheet>
  );
}
