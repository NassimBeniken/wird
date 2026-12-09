"use client";

import { VerseBlock } from "@/components/verse-block";
import { usePage } from "@/lib/hooks";
import { pageOfVerse, surah } from "@/lib/quran";
import { useStore } from "@/lib/store";

/** French and phonetic text for the verses of one mushaf page (fold/tabletop view). */
export function PageTranslation({
  pageNumber,
  selectedKey,
  onSelectVerse,
}: {
  pageNumber: number;
  selectedKey: string | null;
  onSelectVerse: (key: string) => void;
}) {
  const { page } = usePage(pageNumber);
  const layers = useStore((s) => s.settings.layers);
  const shown = { ar: false, tr: layers.tr, fr: layers.fr || !layers.tr };

  return (
    <div className="h-full overflow-y-auto overscroll-contain px-2" onClick={(e) => e.stopPropagation()}>
      {/* Short pages sit in the middle of the column, like the Arabic page beside them. */}
      <div className="mx-auto flex min-h-full max-w-[38rem] flex-col justify-center py-3">
        {page?.verses.map((v) => (
          <div key={v.k}>
            {v.a === 1 && (
              <p className="px-3 pt-2 pb-1 font-serif text-[15px] text-gold">
                {surah(v.s).tr}, {surah(v.s).fr}
              </p>
            )}
            {pageOfVerse(v.k) !== pageNumber && v.k === page.verses[0].k ? (
              <p className="px-3 pt-1 text-[13px] text-muted-foreground">Suite du verset {v.a}</p>
            ) : null}
            <VerseBlock verse={v} layers={shown} compact selected={selectedKey === v.k} onSelect={onSelectVerse} />
          </div>
        ))}
      </div>
    </div>
  );
}
