// Date helpers for the business's time zone (Asia/Kolkata for now), so a
// visit at "3 pm" means 3 pm in the studio, wherever the server runs.

function parts(utcMs: number, timeZone: string) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  return p as Record<"year" | "month" | "day" | "hour" | "minute" | "second", string>;
}

function offsetMs(utcMs: number, timeZone: string) {
  const p = parts(utcMs, timeZone);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** "2026-12-04T15:30" in the given zone -> ISO timestamp, or null if invalid. */
export function zonedLocalToIso(local: string, timeZone: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(guess)) return null;
  let utc = guess - offsetMs(guess, timeZone);
  utc = guess - offsetMs(utc, timeZone); // settle across DST changes
  return new Date(utc).toISOString();
}

/** ISO timestamp -> "2026-12-04T15:30" in the given zone (for datetime-local inputs). */
export function isoToZonedLocal(iso: string, timeZone: string): string {
  const p = parts(new Date(iso).getTime(), timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function formatDateTime(iso: string, timeZone: string) {
  return new Date(iso).toLocaleString("en-IN", { timeZone, dateStyle: "medium", timeStyle: "short" });
}

export function formatDate(isoOrDate: string, timeZone: string) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate) ? new Date(isoOrDate + "T12:00:00Z") : new Date(isoOrDate);
  return d.toLocaleDateString("en-IN", { timeZone: /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate) ? "UTC" : timeZone, dateStyle: "medium" });
}
