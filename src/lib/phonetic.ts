/**
 * French-friendly phonetic reading of the KFGQPC Hafs text.
 *
 * Built for readers who do not read Arabic script: it follows how a verse is
 * recited (assimilated article, long vowels, doubled letters, pause at the end
 * of the verse) rather than a letter-by-letter transliteration.
 * It is a reading aid, not a substitute for learning tajwid.
 *
 * KFGQPC encoding notes:
 * - U+06E1 is the sukun; U+0652 and U+06E0 mark a silent letter.
 * - Open tanwin: U+0657 (an), U+065E (un), U+0656 (in).
 * - U+0670 superscript alef, U+06E5 / U+06E6 small waw / yeh lengthen a vowel.
 * - U+06E2 / U+06ED small meem: the n before is pronounced m (iqlab).
 */

const FATHA = "َ";
const DAMMA = "ُ";
const KASRA = "ِ";
const SHADDA = "ّ";
const SUKUN = "ۡ";
const SILENT = ["ْ", "۠"];
const TANWIN_A = ["ً", "ٗ"];
const TANWIN_U = ["ٌ", "ٞ"];
const TANWIN_I = ["ٍ", "ٖ"];
const SUPER_ALEF = "ٰ";
const MADDAH = "ٓ";
const HAMZA_ABOVE = "ٔ";
const HAMZA_BELOW = "ٕ";
const SMALL_MEEM = ["ۢ", "ۭ"];
const SMALL_WAW = "ۥ";
const SMALL_YEH = "ۦ";
const SMALL_HIGH_YEH = "ۧ";
const WASLA = "ٱ";
const TATWEEL = "ـ";

const CONSONANTS: Record<string, string> = {
  ب: "b",
  ت: "t",
  ث: "th",
  ج: "j",
  ح: "h",
  خ: "kh",
  د: "d",
  ذ: "dh",
  ر: "r",
  ز: "z",
  س: "s",
  ش: "ch",
  ص: "s",
  ض: "d",
  ط: "t",
  ظ: "z",
  ع: "‘",
  غ: "gh",
  ف: "f",
  ق: "q",
  ك: "k",
  ل: "l",
  م: "m",
  ن: "n",
  ه: "h",
  و: "w",
  ي: "y",
  ة: "t",
};

const HAMZAS = new Set(["ء", "أ", "إ", "ؤ", "ئ"]);
const ALEF = "ا";
const ALEF_MAKSURA = "ى";
const WAW = "و";
const YEH = "ي";
const LAM = "ل";
const TEH_MARBUTA = "ة";

/** Names of the isolated letters opening some surahs (Alif Lam Mim...). */
const LETTER_NAMES: Record<string, string> = {
  ا: "Alif",
  ل: "Lâm",
  م: "Mîm",
  ص: "Sâd",
  ر: "Râ",
  ك: "Kâf",
  ه: "Hâ",
  ي: "Yâ",
  ع: "‘Ayn",
  ط: "Tâ",
  س: "Sîn",
  ح: "Hâ",
  ق: "Qâf",
  ن: "Noûn",
};

type Letter = { base: string; marks: string };

const VOWEL_MARKS = [FATHA, DAMMA, KASRA, SHADDA, SUKUN, SUPER_ALEF, ...TANWIN_A, ...TANWIN_U, ...TANWIN_I];

function isMark(ch: string) {
  const c = ch.codePointAt(0)!;
  return (
    (c >= 0x064b && c <= 0x065f) ||
    c === 0x0670 ||
    (c >= 0x06d6 && c <= 0x06ed && c !== 0x06de && c !== 0x06e5 && c !== 0x06e6 && c !== 0x06e9)
  );
}

function letters(word: string): Letter[] {
  const out: Letter[] = [];
  for (const ch of word) {
    if (isMark(ch)) {
      if (out.length) out[out.length - 1].marks += ch;
      continue;
    }
    out.push({ base: ch, marks: "" });
  }
  return out;
}

const has = (l: Letter | undefined, ...m: string[]) => !!l && m.some((x) => l.marks.includes(x));

type Out = {
  text: string;
  /** what the last sound was, for pause rules */ last: "short" | "tanwin-a" | "tanwin" | "other";
};

function wordToPhonetic(word: string, atStart: boolean): Out {
  const ls = letters(word);
  // Isolated letters (Alif Lam Mim, Ya Sin...): no vowel marks at all.
  if (ls.length && ls.every((l) => !VOWEL_MARKS.some((m) => l.marks.includes(m)) && LETTER_NAMES[l.base])) {
    return { text: ls.map((l) => LETTER_NAMES[l.base]).join("-"), last: "other" };
  }

  let s = "";
  let last: Out["last"] = "other";
  let assimilatedArticle = false;
  let articleLam = false;
  const lengthen = () => {
    if (s.endsWith("a")) s = s.slice(0, -1) + "â";
    else if (s.endsWith("i")) s = s.slice(0, -1) + "î";
    else if (s.endsWith("ou")) s = s.slice(0, -2) + "oû";
    last = "other";
  };

  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    const next = ls[i + 1];
    const { base } = l;

    if (base === SMALL_WAW || base === SMALL_YEH) {
      lengthen();
      continue;
    }
    if (base === "۞" || base === "۩") continue;
    if (has(l, ...SILENT)) continue;

    if (base === WASLA) {
      if (atStart && i === 0) {
        s += next?.base === LAM ? "a" : "i";
        last = "short";
      }
      // Definite article: wasla + lam.
      if (next?.base === LAM) articleLam = true;
      continue;
    }

    let cons: string | null;
    if (base === TATWEEL) {
      if (!has(l, HAMZA_ABOVE, HAMZA_BELOW)) {
        if (has(l, SUPER_ALEF)) lengthen();
        continue;
      }
      cons = "'";
    } else if (HAMZAS.has(base)) {
      cons = "'";
    } else if (base === ALEF) {
      if (has(l, HAMZA_ABOVE, HAMZA_BELOW)) {
        cons = "'";
      } else {
        // Long a after a fatha, silent after tanwin, otherwise part of a madd.
        if (last === "tanwin-a") continue;
        if (s.endsWith("a") || has(l, MADDAH)) lengthen();
        if (!s.endsWith("â") && i === 0) s += "a";
        continue;
      }
    } else if (base === ALEF_MAKSURA) {
      if (has(l, SUPER_ALEF) || s.endsWith("a")) {
        if (!s.endsWith("a")) s += "a";
        lengthen();
        continue;
      }
      if (last === "tanwin-a") continue;
      if (s.endsWith("i")) {
        lengthen();
        continue;
      }
      cons = "y";
    } else if ((base === WAW || base === YEH) && !VOWEL_MARKS.some((m) => l.marks.includes(m))) {
      // Bare waw / yeh: lengthens the vowel before it.
      if ((base === WAW && s.endsWith("ou")) || (base === YEH && s.endsWith("i"))) {
        lengthen();
        if (has(l, SMALL_HIGH_YEH)) s += "";
        continue;
      }
      cons = CONSONANTS[base];
    } else {
      cons = CONSONANTS[base] ?? null;
      if (cons === null) continue;
    }

    const bare = !VOWEL_MARKS.some((m) => l.marks.includes(m)) && !has(l, MADDAH);
    // Assimilation (idgham): a consonant written without any mark before a
    // doubled letter merges into it.
    if (bare && next && has(next, SHADDA) && cons !== "'") {
      if (base === LAM && articleLam && next.base !== LAM) assimilatedArticle = true;
      articleLam = false;
      continue;
    }
    if (has(l, ...SMALL_MEEM) && base === "ن") cons = "m";

    if (has(l, SHADDA)) {
      if (i === 0) {
        // A doubled first letter comes from the previous word (idgham): say it once.
        s += cons;
      } else if (assimilatedArticle) {
        s += `${cons}-${cons}`;
        assimilatedArticle = false;
      } else {
        s += cons + cons;
      }
    } else {
      s += cons;
    }

    if (articleLam && base === LAM && has(l, SUKUN)) {
      s += "-";
      articleLam = false;
      continue;
    }
    articleLam = false;

    const meem = has(l, ...SMALL_MEEM) ? "m" : "n";
    if (has(l, ...TANWIN_A)) {
      s += "a" + meem;
      last = "tanwin-a";
    } else if (has(l, ...TANWIN_U)) {
      s += "ou" + meem;
      last = "tanwin";
    } else if (has(l, ...TANWIN_I)) {
      s += "i" + meem;
      last = "tanwin";
    } else if (has(l, FATHA)) {
      s += "a";
      last = "short";
      if (has(l, SUPER_ALEF)) lengthen();
    } else if (has(l, DAMMA)) {
      s += "ou";
      last = "short";
    } else if (has(l, KASRA)) {
      s += "i";
      last = "short";
    } else if (has(l, SUPER_ALEF)) {
      s += "â";
      last = "other";
    } else {
      last = "other";
    }
    if (base === TEH_MARBUTA) last = last === "other" ? "other" : last;
  }

  if (s.startsWith("'")) s = s.slice(1);
  return { text: s, last };
}

/** Pause form at the end of a verse: short final vowels and tanwin are dropped. */
function pause(word: string, out: Out): string {
  let t = out.text;
  const endsWithMarbuta = word.replace(/[^ء-يٱ]/g, "").endsWith("ة");
  if (out.last === "tanwin-a") t = endsWithMarbuta ? t.replace(/t?a[nm]$/, "h") : t.slice(0, -2) + "â";
  else if (out.last === "tanwin") t = t.replace(/(oun|in|oum|im)$/, "");
  else if (out.last === "short") t = t.replace(/(ou|a|i)$/, "");
  if (endsWithMarbuta && out.last !== "tanwin-a") t = t.replace(/t$/, "h");
  return t;
}

export function phonetic(arabic: string): string {
  const words = arabic
    .replace(/[٠-٩ ]/g, " ")
    .replace(/[۞۩]/g, " ")
    .split(/\s+/)
    .filter((w) => /[ء-يٱ]/.test(w));
  const parts = words.map((w, i) => {
    const out = wordToPhonetic(w, i === 0);
    return i === words.length - 1 ? pause(w, out) : out.text;
  });
  let text = parts.join(" ").replace(/\s+/g, " ").trim();
  text = text.replace(/llah/g, "llâh").replace(/llâhâ/g, "llâha").replace(/-'/g, "-");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
