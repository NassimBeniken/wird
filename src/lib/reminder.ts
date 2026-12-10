"use client";

import { getState, setReminder } from "./store";

/**
 * Daily reminder by push notification. The server (src/app/api/reminder)
 * keeps the subscription and sends the notification at the chosen time.
 * On iPhone, notifications only exist for the app installed on the home screen.
 */
export type ReminderSupport = "ok" | "install" | "unsupported" | "denied";

export function reminderSupport(): ReminderSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;
  if (ios && !standalone) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function subscription(create: boolean): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing || !create) return existing;
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) throw new Error("Les rappels ne sont pas encore configurés sur ce serveur.");
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

function zone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Asks for permission (from a tap), subscribes and saves the time on the server. */
export async function enableReminder(time: string) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Les notifications sont refusées pour Wird.");
  const sub = await subscription(true);
  if (!sub) throw new Error("Impossible d’activer les notifications.");
  const res = await fetch("/api/reminder", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON(), time, tz: zone() }),
  });
  if (!res.ok) throw new Error("Le serveur n’a pas enregistré le rappel. Réessaie plus tard.");
  setReminder({ time });
}

export async function disableReminder() {
  const sub = await subscription(false).catch(() => null);
  if (sub) {
    await fetch("/api/reminder", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  setReminder(null);
}

export async function testReminder() {
  const sub = await subscription(false);
  if (!sub) throw new Error("Le rappel n’est plus actif sur ce téléphone : réactive-le.");
  const res = await fetch("/api/reminder/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });
  if (!res.ok) throw new Error("La notification d’essai n’est pas partie. Réessaie plus tard.");
}

/** Today's wird is done: the server skips today's reminder. Best effort. */
export function reminderDoneToday() {
  if (!getState().reminder || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void subscription(false)
    .then((sub) =>
      sub
        ? fetch("/api/reminder/done", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint, tz: zone() }),
          })
        : null,
    )
    .catch(() => {});
}
