"use client";

import { cn } from "@/lib/utils";

const C = 100;
const R = 82;
const STROKE = 15;
const GAP = 2.4; // degrees between juz

function polar(deg: number, r = R) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)] as const;
}

function arc(from: number, to: number, r = R) {
  const [x1, y1] = polar(from, r);
  const [x2, y2] = polar(to, r);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Eight-pointed star (the rub el hizb mark of the mushaf). */
function star(r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 === 0 ? r : r * 0.76;
    const [x, y] = polar(i * 22.5, rr);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

/**
 * The khatma as an illuminated rosette: 30 segments, one per juz, filled in
 * gold as its pages are read. `current` marks the juz being read.
 */
export function Rosette({
  progress,
  current,
  animate,
  className,
  children,
}: {
  progress: number[];
  current?: number;
  animate?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const span = 360 / 30;
  return (
    <div className={cn("relative aspect-square w-full", className)}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle
          cx={C}
          cy={C}
          r={R + STROKE / 2 + 3}
          fill="none"
          stroke="var(--gold)"
          strokeOpacity={0.35}
          strokeWidth={0.6}
        />
        <circle
          cx={C}
          cy={C}
          r={R - STROKE / 2 - 3}
          fill="none"
          stroke="var(--gold)"
          strokeOpacity={0.35}
          strokeWidth={0.6}
        />
        {progress.map((f, i) => {
          const a0 = i * span + GAP / 2;
          const a1 = (i + 1) * span - GAP / 2;
          const filled = Math.max(0, Math.min(1, f));
          return (
            <g key={i}>
              <path d={arc(a0, a1)} fill="none" stroke="var(--line)" strokeWidth={STROKE} />
              {filled > 0 && (
                <path
                  d={arc(a0, a0 + (a1 - a0) * filled)}
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth={STROKE}
                  className={animate ? "animate-in fade-in fill-mode-both duration-500" : undefined}
                  style={animate ? { animationDelay: `${i * 45}ms` } : undefined}
                />
              )}
              {current === i + 1 && (
                <circle
                  cx={polar((a0 + a1) / 2, R + STROKE / 2 + 7)[0]}
                  cy={polar((a0 + a1) / 2, R + STROKE / 2 + 7)[1]}
                  r={2.4}
                  fill="var(--lapis)"
                />
              )}
            </g>
          );
        })}
        <polygon points={star(46)} fill="none" stroke="var(--gold)" strokeOpacity={0.55} strokeWidth={0.8} />
      </svg>
      {children && (
        <div className="absolute inset-[24%] flex flex-col items-center justify-center text-center">{children}</div>
      )}
    </div>
  );
}
