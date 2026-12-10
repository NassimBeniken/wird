import { isValidZone, localNow, readReminder, saveReminder } from "@/lib/server/reminders";

/** The wird is done today on this phone: no reminder until tomorrow. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return Response.json({ error: "Demande incomplète." }, { status: 400 });
  const r = await readReminder(body.endpoint).catch(() => null);
  if (!r) return Response.json({ ok: false }, { status: 404 });
  const tz = isValidZone(body.tz) ? body.tz : r.tz;
  await saveReminder({ ...r, doneDay: localNow(tz).day });
  return Response.json({ ok: true });
}
