"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Rosette } from "@/components/rosette";
import { useStore } from "@/lib/store";

/** Shown when the 604th page of a khatma is read. */
export function KhatmaDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const count = useStore((s) => s.khatma.completed.length);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-3xl p-8 text-center" showCloseButton={false}>
        <div className="mx-auto w-40">
          <Rosette progress={Array(30).fill(1)} animate />
        </div>
        <DialogTitle className="mt-4 font-serif text-2xl">Khatma terminée</DialogTitle>
        <DialogDescription className="text-[16px] leading-relaxed">
          Tu as lu le Coran en entier{count > 1 ? ` pour la ${count}e fois avec Wird` : ""}. Qu’Allah l’accepte de toi.
          Une nouvelle khatma commence aujourd’hui.
        </DialogDescription>
        <Button className="mt-4 h-11 w-full rounded-xl text-[15px]" onClick={() => onOpenChange(false)}>
          Commencer la suivante
        </Button>
      </DialogContent>
    </Dialog>
  );
}
