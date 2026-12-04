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

  const timeInput =
    "min-h-12 w-full min-w-0 rounded-xl border-2 border-zinc-300 bg-white px-3 text-lg focus:border-brand-600 focus:outline-none";

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Opening hours</legend>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-semibold text-zinc-900" aria-hidden>
          Opening hours
        </p>
        <button
          type="button"
          onClick={copyMondayToAll}
          className="min-h-10 rounded-lg px-2 text-base font-medium text-brand-700 underline hover:bg-brand-50"
        >
          Copy Monday to every day
        </button>
      </div>
      <input type="hidden" name={name} value={toJson(rows)} />
      <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200">
        {DAYS.map((d) => {
          const open = rows[d].open;
          return (
            // Phone: day and switch on one line, the two times underneath.
            // Wider screens: everything on one line.
            <div key={d} className="grid gap-3 px-4 py-3 sm:grid-cols-[9rem_8rem_1fr] sm:items-center">
              <div className="flex items-center justify-between gap-3 sm:contents">
                <span className="text-lg font-semibold text-zinc-900">{LABELS[d]}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={open}
                  aria-label={`${LABELS[d]}: ${open ? "open" : "closed"}`}
                  onClick={() => update(d, { open: !open })}
                  className="flex items-center gap-2 text-base font-medium"
                >
                  <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${open ? "bg-brand-600" : "bg-zinc-300"}`}>
                    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${open ? "left-[1.375rem]" : "left-0.5"}`} />
                  </span>
                  <span className={open ? "text-brand-800" : "text-zinc-500"}>{open ? "Open" : "Closed"}</span>
                </button>
              </div>
              {open ? (
                // Phone: "Opens" and "Closes" each get a full-width row, so the
                // time (with AM/PM) is never cut off. Wider: one line with "to".
                <div className="grid grid-cols-[4.5rem_1fr] items-center gap-x-3 gap-y-2 sm:grid-cols-[1fr_auto_1fr]">
                  <span className="text-base text-zinc-600 sm:hidden">Opens</span>
                  <input
                    type="time"
                    aria-label={`${LABELS[d]} opens`}
                    value={rows[d].from}
                    onChange={(e) => update(d, { from: e.target.value })}
                    className={timeInput}
                  />
                  <span className="text-base text-zinc-600 sm:text-zinc-500">
                    <span className="sm:hidden">Closes</span>
                    <span className="hidden sm:inline">to</span>
                  </span>
                  <input
                    type="time"
                    aria-label={`${LABELS[d]} closes`}
                    value={rows[d].to}
                    onChange={(e) => update(d, { to: e.target.value })}
                    className={timeInput}
                  />
                </div>
              ) : (
                <span className="hidden text-base text-zinc-500 sm:block">Closed all day</span>
              )}
            </div>
          );
        })}
      </div>
      {error?.length ? <p className="mt-1 text-base font-medium text-red-700">⚠ {error[0]}</p> : null}
    </fieldset>
  );
}
