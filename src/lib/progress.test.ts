import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "./dates";
import { completedJuzWith, nextUnread, streak, todayPlan, todayWird } from "./progress";
import { juzPages } from "./quran";
import { defaultState, type State } from "./store";

const TODAY = "2026-12-09"; // a Wednesday

function withLog(days: Record<number, number>, patch: Partial<State> = {}): State {
  const s = defaultState();
  for (const [offset, pages] of Object.entries(days)) {
    s.log[addDays(TODAY, Number(offset))] = Array.from({ length: pages }, (_, i) => i + 1);
  }
  return { ...s, ...patch };
}

test("streak counts consecutive days and ignores an unread today", () => {
  assert.equal(streak(withLog({ "-1": 2, "-2": 1, "-3": 4 }), TODAY).days, 3);
  assert.equal(streak(withLog({ 0: 1, "-1": 2 }), TODAY).days, 2);
  assert.equal(streak(withLog({}), TODAY).days, 0);
});

test("one missed day per week is forgiven", () => {
  const s = streak(withLog({ 0: 1, "-1": 1, "-3": 1, "-4": 1 }), TODAY);
  assert.equal(s.days, 4);
  assert.deepEqual(s.graceDays, [addDays(TODAY, -2)]);
});

test("two missed days in a row end the streak", () => {
  assert.equal(streak(withLog({ 0: 1, "-3": 1 }), TODAY).days, 1);
});

test("a missed day right after a grace day is not forgiven", () => {
  assert.equal(streak(withLog({ 0: 1, "-2": 1, "-4": 1 }), TODAY).days, 2);
});

test("khatma plan spreads remaining pages over remaining days", () => {
  const s = defaultState();
  s.goal = { kind: "khatma", days: 30 };
  s.khatma.start = TODAY;
  assert.equal(todayPlan(s, TODAY).target, Math.ceil(604 / 30));
  s.khatma.start = addDays(TODAY, -10);
  s.khatma.read = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(todayPlan(s, TODAY).target, Math.ceil(504 / 20));
});

test("pages read today do not raise today's khatma target", () => {
  const s = defaultState();
  s.goal = { kind: "khatma", days: 30 };
  s.khatma.start = TODAY;
  s.khatma.read = [1, 2, 3, 4, 5];
  s.log[TODAY] = [1, 2, 3, 4, 5];
  const plan = todayPlan(s, TODAY);
  assert.equal(plan.target, Math.ceil(604 / 30));
  assert.equal(plan.readToday, 5);
});

test("weekly goal splits what is left over the rest of the week", () => {
  const s = withLog({ "-1": 6, "-2": 4 }); // Mon 4, Tue 6
  s.goal = { kind: "weekly", pages: 24 };
  assert.equal(todayPlan(s, TODAY).target, Math.ceil(14 / 5));
});

test("next unread page and juz completion", () => {
  const s = defaultState();
  s.khatma.read = [1, 2, 3];
  assert.equal(nextUnread(s, 1), 4);
  const [a, b] = juzPages(1);
  s.khatma.read = Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.equal(completedJuzWith(s, b), 1);
});

test("today's wird starts at the cursor and stays put once reading starts", () => {
  const s = defaultState();
  s.goal = { kind: "daily", pages: 5 };
  s.cursor = 57;
  assert.deepEqual([todayWird(s, TODAY).from, todayWird(s, TODAY).to], [57, 61]);
  s.wirdDay = { day: TODAY, from: 57 };
  s.cursor = 59;
  s.log[TODAY] = [57, 58];
  const w = todayWird(s, TODAY);
  assert.deepEqual([w.from, w.to, w.readToday, w.done], [57, 61, 2, false]);
  s.wirdDay = { day: addDays(TODAY, -1), from: 52 };
  assert.equal(todayWird(s, TODAY).from, 59);
});

test("the wird never runs past the last page", () => {
  const s = defaultState();
  s.goal = { kind: "daily", pages: 10 };
  s.cursor = 600;
  assert.equal(todayWird(s, TODAY).to, 604);
});
