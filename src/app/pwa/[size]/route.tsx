import { renderIcon } from "@/lib/icon";

const SIZES = ["192", "512", "maskable"] as const;

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }));
}

export async function GET(_req: Request, ctx: RouteContext<"/pwa/[size]">) {
  const { size } = await ctx.params;
  if (size === "maskable") return renderIcon(512, 0.28);
  const n = size === "192" ? 192 : 512;
  return renderIcon(n, 0.16);
}
