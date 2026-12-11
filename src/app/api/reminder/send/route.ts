import { repairReminders } from "@/lib/server/plan-reminder";

/**
 * Safety net for the reminders, called once a day by Vercel Cron (vercel.json).
 * The daily sending itself is done by src/workflows/daily-reminder.ts.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Non autorisé." }, { status: 401 });
  }
  return Response.json(await repairReminders());
}
