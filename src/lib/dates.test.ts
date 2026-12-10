import { test } from "node:test";
import assert from "node:assert/strict";
import { hijriDate, hijriParts, tabularHijri } from "./dates";

test("hijri date uses French month names", () => {
  assert.equal(hijriDate(new Date(2026, 11, 11)), "2 rajab 1448");
});

test("tabular fallback stays within a day of Umm al-Qura", () => {
  for (let i = 0; i < 800; i += 7) {
    const d = new Date(2026, 0, 1 + i);
    const real = hijriParts(d);
    const tab = tabularHijri(d);
    const index = (h: { day: number; month: number; year: number }) => h.year * 354.37 + (h.month - 1) * 29.53 + h.day;
    assert.ok(
      Math.abs(index(real) - index(tab)) <= 2,
      `${d.toDateString()}: ${JSON.stringify(real)} vs ${JSON.stringify(tab)}`,
    );
  }
});
