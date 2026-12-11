import { start } from "workflow/api";
import { dailyReminder } from "@/workflows/daily-reminder";
import {
  isPlanLost,
  listReminderPaths,
  nextOccurrence,
  pathFor,
  readPath,
  saveReminder,
  sendIfDue,
  type Reminder,
} from "./reminders";

/** Saves a reminder and starts its next wake-up, which replaces any earlier one. */
export async function planReminder(r: Reminder) {
  const plan = { id: crypto.randomUUID(), at: nextOccurrence(r.time, r.tz).toISOString() };
  await start(dailyReminder, [pathFor(r.subscription.endpoint), plan.id, plan.at]);
  await saveReminder({ ...r, plan });
}

/** Safety net, once a day: sends late reminders and restarts wake-ups that got lost. */
export async function repairReminders() {
  const paths = await listReminderPaths();
  let sent = 0;
  let repaired = 0;
  for (const path of paths) {
    try {
      const r = await readPath(path);
      if (!r || !isPlanLost(r)) continue;
      if (await sendIfDue(r)) sent++;
      // Read again: sending updates the reminder, or deletes it if the phone unsubscribed.
      const current = await readPath(path);
      if (!current) continue;
      await planReminder(current);
      repaired++;
    } catch (e) {
      // One failing phone must not stop the others.
      console.error("Reminder repair failed", e);
    }
  }
  return { checked: paths.length, sent, repaired };
}
