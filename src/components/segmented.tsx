"use client";

import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: React.ReactNode; hint?: string };

/** One choice among a few, shown side by side. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex rounded-xl bg-secondary p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-10 flex-1 rounded-[0.6rem] px-2 text-[15px] transition-[background-color,color,box-shadow] duration-150",
              active
                ? "bg-surface font-medium text-foreground shadow-[0_1px_0_var(--line),0_0_0_1px_var(--line)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** On/off chip used for the text layers (arabe, phonétique, français). */
export function LayerChip({
  active,
  onToggle,
  children,
}: {
  active: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={cn(
        "min-h-10 flex-1 rounded-xl border px-3 text-[15px] transition-colors duration-150",
        active ? "border-lapis bg-lapis-soft text-lapis" : "border-line text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
