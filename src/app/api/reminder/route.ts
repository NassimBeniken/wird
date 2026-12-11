import { deleteReminder, isValidSubscription, isValidTime, isValidZone, readReminder } from "@/lib/server/reminders";
import { planReminder } from "@/lib/server/plan-reminder";

/** Turns the daily reminder on (or changes its time) for this phone. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isValidSubscription(body?.subscription) || !isValidTime(body?.time) || !isValidZone(body?.tz)) {
    return Response.json({ error: "Demande incomplète." }, { status: 400 });
  }
  const previous = await readReminder(body.subscription.endpoint).catch(() => null);
  await planReminder({
    subscription: body.subscription,
    time: body.time,
    tz: body.tz,
    doneDay: previous?.doneDay,
    // A new time gets its own reminder, even if today's was already sent.
    lastSent: previous?.time === body.time ? previous?.lastSent : undefined,
  });
  return Response.json({ ok: true });
}

/** Turns it off. */
export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return Response.json({ error: "Demande incomplète." }, { status: 400 });
  await deleteReminder(body.endpoint);
  return Response.json({ ok: true });
}
