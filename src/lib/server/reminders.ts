import { createHash } from "node:crypto";
import { del, get, list, put } from "@vercel/blob";
import { sendNotification, setVapidDetails, type PushSubscription } from "web-push";

/**
 * Daily reminders. Each phone that turns them on is stored as one private
 * blob: its push subscription, the time it wants the reminder (in its own
 * time zone) and the last days it was reminded or already read.
 */
export type Reminder = {
  subscription: PushSubscription;
  /** "HH:MM", local time of the phone. */
  time: string;
  /** IANA time zone, e.g. "Europe/Paris". */
  tz: string;
  /** Local day (YYYY-MM-DD) the wird was already done: no reminder that day. */
  doneDay?: string;
  lastSent?: string;
};

const PREFIX = "reminders/";

function pathFor(endpoint: string) {
  return `${PREFIX}${createHash("sha256").update(endpoint).digest("hex").slice(0, 32)}.json`;
}

export function isValidSubscription(s: unknown): s is PushSubscription {
  const sub = s as PushSubscription;
  return (
    typeof sub?.endpoint === "string" &&
    sub.endpoint.startsWith("https://") &&
    typeof sub.keys?.p256dh === "string" &&
    typeof sub.keys?.auth === "string"
  );
}

export function isValidTime(t: unknown): t is string {
  return typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function isValidZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function saveReminder(r: Reminder) {
  await put(pathFor(r.subscription.endpoint), JSON.stringify(r), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

export async function readReminder(endpoint: string): Promise<Reminder | null> {
  return readPath(pathFor(endpoint));
}

async function readPath(pathname: string): Promise<Reminder | null> {
  const res = await get(pathname, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text()) as Reminder;
}

export async function deleteReminder(endpoint: string) {
  await del(pathFor(endpoint)).catch(() => {});
}

/** Day and "HH:MM" right now in a time zone. */
export function localNow(tz: string, now = new Date()): { day: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Due once the chosen time has passed today, unless already sent or already read. */
export function isDue(r: Reminder, now = new Date()): boolean {
  const { day, time } = localNow(r.tz, now);
  return time >= r.time && r.lastSent !== day && r.doneDay !== day;
}

function configure() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw new Error("VAPID keys are not set");
  setVapidDetails("https://mywird.vercel.app", pub, priv);
}

const MESSAGES = [
  "Ton wird du jour t’attend. Quelques pages, et ta série continue.",
  "Un moment pour le Coran ? Ton wird du jour est prêt.",
  "Quelques pages aujourd’hui valent mieux que beaucoup demain. Ton wird t’attend.",
];

/** Sends one reminder. Returns false when the phone unsubscribed (the reminder is then deleted). */
export async function sendReminder(r: Reminder, test = false): Promise<boolean> {
  configure();
  const body = test
    ? "Les rappels fonctionnent : tu recevras le prochain à l’heure choisie."
    : MESSAGES[new Date().getDate() % MESSAGES.length];
  try {
    await sendNotification(r.subscription, JSON.stringify({ title: "Wird", body, url: "/" }), {
      TTL: 6 * 3600,
      urgency: "normal",
    });
    return true;
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      await deleteReminder(r.subscription.endpoint);
      return false;
    }
    throw e;
  }
}

/** Sends every reminder that is due. Called every 15 minutes by the scheduled workflow. */
export async function sendDueReminders(now = new Date()) {
  let cursor: string | undefined;
  let sent = 0;
  let checked = 0;
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
    cursor = page.hasMore ? page.cursor : undefined;
    for (const b of page.blobs) {
      checked++;
      const r = await readPath(b.pathname).catch(() => null);
      if (!r || !isDue(r, now)) continue;
      try {
        if (await sendReminder(r)) {
          await saveReminder({ ...r, lastSent: localNow(r.tz, now).day });
          sent++;
        }
      } catch {
        // One failing phone must not stop the others.
      }
    }
  } while (cursor);
  return { checked, sent };
}
