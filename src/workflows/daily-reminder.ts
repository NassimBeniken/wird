import { sleep } from "workflow";
import { start } from "workflow/api";
import { nextOccurrence, readPath, saveReminder, sendIfDue } from "@/lib/server/reminders";

/**
 * One wake-up of one phone's reminder: sleeps until the chosen time, sends the
 * notification, then starts the next day's wake-up. The reminder keeps the id
 * of the wake-up in charge (`plan.id`), so changing the time or turning the
 * reminder off makes older ones stop by themselves.
 */
export async function dailyReminder(path: string, id: string, at: string) {
  "use workflow";
  await sleep(new Date(at));
  try {
    await send(path, id);
  } catch {
    // Today's notification is lost, tomorrow's must still be planned.
  }
  const nextId = crypto.randomUUID();
  const next = await planNext(path, id, nextId);
  // "latest": tomorrow runs the newest deployment, not the one that started the chain.
  if (next) await start(dailyReminder, [path, nextId, next], { deploymentId: "latest" });
}

async function send(path: string, id: string) {
  "use step";
  const r = await readPath(path);
  if (r?.plan?.id !== id) return false;
  return sendIfDue(r);
}

/** Puts the next wake-up in charge. Null when this one was replaced or the reminder turned off. */
async function planNext(path: string, id: string, nextId: string): Promise<string | null> {
  "use step";
  const r = await readPath(path);
  if (r?.plan?.id === nextId) return r.plan.at; // Retry of a step that had already saved.
  if (r?.plan?.id !== id) return null;
  const at = nextOccurrence(r.time, r.tz).toISOString();
  await saveReminder({ ...r, plan: { id: nextId, at } });
  return at;
}
