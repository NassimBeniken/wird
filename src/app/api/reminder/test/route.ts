import { readReminder, sendReminder } from "@/lib/server/reminders";

/** Sends a reminder right now to this phone, to check that notifications arrive. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return Response.json({ error: "Demande incomplète." }, { status: 400 });
  const r = await readReminder(body.endpoint).catch(() => null);
  if (!r) return Response.json({ error: "Rappel introuvable : réactive-le." }, { status: 404 });
  const ok = await sendReminder(r, true).catch(() => false);
  return Response.json({ ok }, { status: ok ? 200 : 502 });
}
