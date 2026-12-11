import { test } from "node:test";
import assert from "node:assert/strict";
import { isDue, isPlanLost, isValidTime, localNow, nextOccurrence, type Reminder } from "./reminders";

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

test("the next wake-up is today if the time is still ahead, otherwise tomorrow", () => {
  const next = (time: string, tz: string, now: string) => nextOccurrence(time, tz, new Date(now)).toISOString();
  assert.equal(next("12:00", "Europe/Paris", "2026-12-11T10:30:00Z"), "2026-12-11T11:00:00.000Z");
  assert.equal(next("12:00", "Europe/Paris", "2026-12-11T11:00:00Z"), "2026-12-12T11:00:00.000Z");
  assert.equal(next("00:30", "Europe/Paris", "2026-12-11T23:00:00Z"), "2026-12-11T23:30:00.000Z");
  assert.equal(next("20:00", "America/New_York", "2026-12-11T11:00:00Z"), "2026-12-12T01:00:00.000Z");
});

test("the chosen time stays the same across a clock change", () => {
  const next = (now: string) => nextOccurrence("12:00", "Europe/Paris", new Date(now)).toISOString();
  assert.equal(next("2027-03-27T11:00:00Z"), "2027-03-28T10:00:00.000Z");
  assert.equal(next("2027-10-30T10:00:00Z"), "2027-10-31T11:00:00.000Z");
  // 02:30 does not exist that night: the reminder still comes, and only once.
  const gap = nextOccurrence("02:30", "Europe/Paris", new Date("2027-03-27T12:00:00Z"));
  assert.ok(nextOccurrence("02:30", "Europe/Paris", gap).getTime() - gap.getTime() > 20 * 3_600_000);
});

test("a missing or overdue wake-up is replaced", () => {
  const r: Reminder = { subscription: sub, time: "12:00", tz: "Europe/Paris" };
  const now = new Date("2026-12-11T11:20:00Z");
  assert.ok(isPlanLost(r, now));
  assert.ok(isPlanLost({ ...r, plan: { id: "a", at: "2026-12-11T11:00:00Z" } }, now));
  assert.ok(!isPlanLost({ ...r, plan: { id: "a", at: "2026-12-11T11:15:00Z" } }, now));
  assert.ok(!isPlanLost({ ...r, plan: { id: "a", at: "2026-12-12T11:00:00Z" } }, now));
});
