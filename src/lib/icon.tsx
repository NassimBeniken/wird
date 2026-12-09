import { ImageResponse } from "next/og";

/** Gold eight-pointed star (rub el hizb) on lapis: the Wird mark. */
export function renderIcon(size: number, padding = 0.2) {
  const inner = size * (1 - padding * 2);
  const c = 50;
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 42 : 32;
    const a = ((i * 22.5 - 90) * Math.PI) / 180;
    pts.push(`${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`);
  }
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#2a4478",
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 100 100">
        <polygon points={pts.join(" ")} fill="none" stroke="#d7b467" strokeWidth={4} strokeLinejoin="round" />
        <circle cx={50} cy={50} r={13} fill="#d7b467" />
      </svg>
    </div>,
    { width: size, height: size },
  );
}
