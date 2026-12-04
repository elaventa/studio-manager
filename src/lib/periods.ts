// Report periods, as dates in the business's time zone.

export const PERIODS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "last_month", label: "Last month" },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** First and last day (YYYY-MM-DD, inclusive) of a period, given today's date. */
export function periodRange(key: PeriodKey, today: string): { from: string; to: string } {
  const t = new Date(today + "T00:00:00Z");
  switch (key) {
    case "today":
      return { from: today, to: today };
    case "week": {
      const back = (t.getUTCDay() + 6) % 7; // weeks start on Monday
      const from = new Date(t);
      from.setUTCDate(t.getUTCDate() - back);
      return { from: iso(from), to: today };
    }
    case "month":
      return { from: today.slice(0, 8) + "01", to: today };
    case "last_month": {
      const first = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1));
      const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 0));
      return { from: iso(first), to: iso(last) };
    }
  }
}

/** Every date from..to inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = new Date(from + "T00:00:00Z"); iso(d) <= to; d.setUTCDate(d.getUTCDate() + 1)) out.push(iso(d));
  return out;
}

/** The day after a date (for "< next day" timestamp filters). */
export function nextDay(date: string) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return iso(d);
}

export const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
