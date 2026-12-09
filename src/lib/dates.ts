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

export function hijriDate(d = new Date()): string {
  try {
    return new Intl.DateTimeFormat("fr-FR-u-ca-islamic-umalqura", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
      .format(d)
      .replace(/\s?(AH|ap\. J\.-C\.|de l’Hégire|H)$/i, "");
  } catch {
    return "";
  }
}

export function longDate(d = new Date()): string {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(d);
}
