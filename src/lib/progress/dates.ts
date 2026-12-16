/** Calendar helpers on Prague day keys ("YYYY-MM-DD"). Pure, usable on server and client. */

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" });

/** Prague calendar day of an ISO timestamp. */
export function pragueDay(iso: string | Date): string {
  return dayFormat.format(typeof iso === "string" ? new Date(iso) : iso);
}

export function todayKey() {
  return pragueDay(new Date());
}

const toUtc = (key: string) => Date.parse(`${key}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(key: string, days: number) {
  return fromUtc(toUtc(key) + days * 86_400_000);
}

/** Days from a to b (b - a). */
export function daysBetween(a: string, b: string) {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** 0 = Monday … 6 = Sunday. */
export function weekday(key: string) {
  return (new Date(toUtc(key)).getUTCDay() + 6) % 7;
}

/** Monday of the week that contains the day. */
export function weekStart(key: string) {
  return addDays(key, -weekday(key));
}

/** "YYYY-MM" of a day key. */
export const monthOf = (key: string) => key.slice(0, 7);

export function addMonths(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  const text = new Intl.DateTimeFormat("cs-CZ", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "12. 12." */
export function shortDay(key: string) {
  const [, m, d] = key.split("-").map(Number);
  return `${d}. ${m}.`;
}

/** "12. 12. 2026" */
export function longDay(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return `${d}. ${m}. ${y}`;
}
