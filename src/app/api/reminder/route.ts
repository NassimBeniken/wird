import {
  deleteReminder,
  isValidSubscription,
  isValidTime,
  isValidZone,
  readReminder,
  saveReminder,
} from "@/lib/server/reminders";

/** Turns the daily reminder on (or changes its time) for this phone. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isValidSubscription(body?.subscription) || !isValidTime(body?.time) || !isValidZone(body?.tz)) {
    return Response.json({ error: "Demande incomplète." }, { status: 400 });
  }
  const previous = await readReminder(body.subscription.endpoint).catch(() => null);
  await saveReminder({
    subscription: body.subscription,
    time: body.time,
    tz: body.tz,
    doneDay: previous?.doneDay,
    lastSent: previous?.lastSent,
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
