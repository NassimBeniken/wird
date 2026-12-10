import { test } from "node:test";
import assert from "node:assert/strict";
import { isDue, isValidTime, localNow, type Reminder } from "./reminders";

const sub = { endpoint: "https://push.example/1", keys: { p256dh: "x", auth: "y" } };

test("local time follows the phone's time zone", () => {
  const at = new Date("2026-12-10T19:05:00Z");
  assert.deepEqual(localNow("Europe/Paris", at), { day: "2026-12-10", time: "20:05" });
  assert.deepEqual(localNow("America/New_York", at), { day: "2026-12-10", time: "14:05" });
});

test("a reminder is due once a day, after its time, unless the wird is done", () => {
  const r: Reminder = { subscription: sub, time: "20:00", tz: "Europe/Paris" };
  assert.equal(isDue(r, new Date("2026-12-10T18:50:00Z")), false);
  assert.equal(isDue(r, new Date("2026-12-10T19:05:00Z")), true);
  assert.equal(isDue({ ...r, lastSent: "2026-12-10" }, new Date("2026-12-10T19:05:00Z")), false);
  assert.equal(isDue({ ...r, doneDay: "2026-12-10" }, new Date("2026-12-10T19:05:00Z")), false);
  assert.equal(isDue({ ...r, lastSent: "2026-12-09" }, new Date("2026-12-10T22:30:00Z")), true);
});

test("times are validated", () => {
  assert.ok(isValidTime("07:30"));
  assert.ok(!isValidTime("24:00"));
  assert.ok(!isValidTime("7:30"));
});
