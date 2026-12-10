/** Local calendar day as YYYY-MM-DD (never UTC: a day ends at the reader's midnight). */
export function dayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((fromDayKey(b).getTime() - fromDayKey(a).getTime()) / 86400000);
}

/** Monday of the week containing `key`. */
export function weekStart(key: string): string {
  const d = fromDayKey(key);
  const offset = (d.getDay() + 6) % 7;
  return addDays(key, -offset);
}

const HIJRI_MONTHS = [
  "mouharram",
  "safar",
  "rabia al-awal",
  "rabia ath-thani",
  "joumada al-oula",
  "joumada ath-thania",
  "rajab",
  "chaabane",
  "ramadan",
  "chawwal",
  "dhou al-qi‘da",
  "dhou al-hijja",
];

export type Hijri = { day: number; month: number; year: number };

/** Tabular Islamic calendar: may differ by a day from Umm al-Qura. */
export function tabularHijri(d: Date): Hijri {
  const toJd = (y: number, m: number, day: number) =>
    day + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439.5 - 1;
  const jd = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 + 2440587.5;
  const year = Math.floor((30 * (jd - 1948439.5) + 10646) / 10631);
  const month = Math.min(12, Math.ceil((jd - (29 + toJd(year, 1, 1))) / 29.5) + 1);
  return { day: jd - toJd(year, month, 1) + 1, month, year };
}

/**
 * Hijri date as numbers. Asks the browser for the Umm al-Qura calendar in
 * numeric form only: some Android browsers compute the right numbers but
 * print Gregorian month names ("2 juillet 1448 av. J.-C."), so the names come
 * from HIJRI_MONTHS. Falls back to the tabular calendar when the browser has
 * no Islamic calendar at all.
 */
export function hijriParts(d = new Date()): Hijri {
  try {
    const format = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
    });
    if (format.resolvedOptions().calendar.startsWith("islamic")) {
      const part = (type: string) => Number(format.formatToParts(d).find((p) => p.type === type)?.value);
      const result = { day: part("day"), month: part("month"), year: part("year") };
      const plausible =
        result.day >= 1 &&
        result.day <= 30 &&
        result.month >= 1 &&
        result.month <= 12 &&
        Math.abs(result.year - tabularHijri(d).year) <= 1;
      if (plausible) return result;
    }
  } catch {
    // No Intl calendar support: use the tabular calendar below.
  }
  return tabularHijri(d);
}

export function hijriDate(d = new Date()): string {
  const { day, month, year } = hijriParts(d);
  return `${day} ${HIJRI_MONTHS[month - 1]} ${year}`;
}

export function longDate(d = new Date()): string {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(d);
}
