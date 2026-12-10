import { sendDueReminders } from "@/lib/server/reminders";

/** Sends the reminders that are due. Called every 15 minutes by .github/workflows/reminders.yml. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Non autorisé." }, { status: 401 });
  }
  return Response.json(await sendDueReminders());
}
