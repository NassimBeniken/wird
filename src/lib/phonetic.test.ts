import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { phonetic } from "./phonetic";
import { pageOfVerse, type Page } from "./quran";

function ar(key: string): string {
  const file = path.resolve(import.meta.dirname, `../../public/data/pages/${pageOfVerse(key)}.json`);
  const page: Page = JSON.parse(readFileSync(file, "utf8"));
  return page.verses.find((v) => v.k === key)!.ar;
}

const EXPECTED: Record<string, string> = {
  "1:1": "Bismi llâhi r-rahmâni r-rahîm",
  "1:2": "Al-hamdou lillâhi rabbi l-‘âlamîn",
  "1:4": "Mâliki yawmi d-dîn",
  "1:5": "Iyyâka na‘boudou wa'iyyâka nasta‘în",
  "2:1": "Alif-Lâm-Mîm",
  "36:1": "Yâ-Sîn",
  "112:1": "Qoul houwa llâhou ahad",
  "112:3": "Lam yalid walam yoûlad",
  "114:1": "Qoul a‘oûdhou birabbi n-nâs",
  "89:28": "Irji‘î ilâ rabbiki râdiyatan mardiyyah",
  "55:13": "Fabi'ayyi âlâ'i rabbikoumâ toukadhdhibân",
};

for (const [key, expected] of Object.entries(EXPECTED)) {
  test(`phonetic ${key}`, () => assert.equal(phonetic(ar(key)), expected));
}

test("no Arabic letters left in any verse", () => {
  const dir = path.resolve(import.meta.dirname, "../../public/data/pages");
  for (let p = 1; p <= 604; p++) {
    const page: Page = JSON.parse(readFileSync(path.join(dir, `${p}.json`), "utf8"));
    for (const v of page.verses) {
      const t = phonetic(v.ar);
      assert.ok(t.length > 0 && !/[؀-ۿ]/.test(t), `${v.k}: ${t}`);
    }
  }
});
