import { DAYS, type OpeningHours } from "@/lib/validation";

// Plain helper (no "use client"), so server pages can call it. A function
// exported from a "use client" file can only be rendered, not called, on the server.
export function summarizeHours(hours: OpeningHours): string {
  const open = DAYS.filter((d) => hours[d]?.length);
  if (open.length === 0) return "No hours set";
  const first = hours[open[0]]![0];
  const same = open.every((d) => hours[d]![0][0] === first[0] && hours[d]![0][1] === first[1]);
  const days = open.length === 7 ? "Every day" : `${open.length} days a week`;
  return same ? `${days}, ${first[0]}–${first[1]}` : days;
}
