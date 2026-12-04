"use client";

import { useState } from "react";
import { DAYS, type Day, type OpeningHours } from "@/lib/validation";

const LABELS: Record<Day, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

type Row = { open: boolean; from: string; to: string };

function toRows(hours: OpeningHours): Record<Day, Row> {
  const hasAny = Object.keys(hours).length > 0;
  return Object.fromEntries(
    DAYS.map((d) => {
      const first = hours[d]?.[0];
      // New branch: default to 11:00–20:00 every day.
      if (!hasAny) return [d, { open: true, from: "11:00", to: "20:00" }];
      return [d, first ? { open: true, from: first[0], to: first[1] } : { open: false, from: "11:00", to: "20:00" }];
    }),
  ) as Record<Day, Row>;
}

function toJson(rows: Record<Day, Row>): string {
  const out: OpeningHours = {};
  for (const d of DAYS) out[d] = rows[d].open ? [[rows[d].from, rows[d].to]] : [];
  return JSON.stringify(out);
}

/**
 * One opening range per day, which covers most studios.
 * Saved as the JSON shape the database expects, in a hidden input.
 */
export function OpeningHoursEditor({
  name,
  defaultValue,
  error,
}: {
  name: string;
  defaultValue: OpeningHours;
  error?: string[];
}) {
  const [rows, setRows] = useState(() => toRows(defaultValue));
  const update = (d: Day, patch: Partial<Row>) => setRows((r) => ({ ...r, [d]: { ...r[d], ...patch } }));

  const copyMondayToAll = () =>
    setRows((r) => Object.fromEntries(DAYS.map((d) => [d, { ...r.mon }])) as Record<Day, Row>);

  return (
    <fieldset>
      <div className="mb-2 flex items-center justify-between">
        <legend className="text-sm font-medium text-zinc-800">Opening hours</legend>
        <button type="button" onClick={copyMondayToAll} className="text-xs text-zinc-600 underline">
          Copy Monday to all days
        </button>
      </div>
      <input type="hidden" name={name} value={toJson(rows)} />
      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
        {DAYS.map((d) => (
          <div key={d} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <label className="flex w-32 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={rows[d].open}
                onChange={(e) => update(d, { open: e.target.checked })}
                className="h-4 w-4"
              />
              {LABELS[d]}
            </label>
            {rows[d].open ? (
              <div className="flex items-center gap-2 text-sm">
                <input
                  type="time"
                  aria-label={`${LABELS[d]} opens`}
                  value={rows[d].from}
                  onChange={(e) => update(d, { from: e.target.value })}
                  className="rounded border border-zinc-300 px-2 py-1"
                />
                <span>to</span>
                <input
                  type="time"
                  aria-label={`${LABELS[d]} closes`}
                  value={rows[d].to}
                  onChange={(e) => update(d, { to: e.target.value })}
                  className="rounded border border-zinc-300 px-2 py-1"
                />
              </div>
            ) : (
              <span className="text-sm text-zinc-500">Closed</span>
            )}
          </div>
        ))}
      </div>
      {error?.length ? <p className="mt-1 text-sm text-red-600">{error[0]}</p> : null}
    </fieldset>
  );
}

export function summarizeHours(hours: OpeningHours): string {
  const open = DAYS.filter((d) => hours[d]?.length);
  if (open.length === 0) return "No hours set";
  const first = hours[open[0]]![0];
  const same = open.every((d) => hours[d]![0][0] === first[0] && hours[d]![0][1] === first[1]);
  const days = open.length === 7 ? "Every day" : `${open.length} days a week`;
  return same ? `${days}, ${first[0]}–${first[1]}` : days;
}
