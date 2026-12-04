"use client";

import { useState } from "react";

export type DayPoint = { date: string; label: string; weekday: string; visits: number; amount: number };

const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/**
 * Bars per day. Tap (or hover, or use the arrow keys) on a bar to see that
 * day's visits and takings; switch between counting visits and takings.
 */
export function DailyChart({ days }: { days: DayPoint[] }) {
  const [metric, setMetric] = useState<"visits" | "amount">("visits");
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const active = hover ?? picked;

  const value = (d: DayPoint) => (metric === "visits" ? d.visits : d.amount);
  const max = Math.max(1, ...days.map(value));
  const totalVisits = days.reduce((a, d) => a + d.visits, 0);
  const totalAmount = days.reduce((a, d) => a + d.amount, 0);
  const shown = active === null ? null : days[active];

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next === null || next < 0 || next >= days.length) return;
    e.preventDefault();
    setPicked(next);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Each day</h2>
        <div className="flex rounded-full border-2 border-brand-200 p-0.5" role="group" aria-label="Show">
          {(["visits", "amount"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={metric === m}
              onClick={() => setMetric(m)}
              className={`rounded-full px-4 py-1.5 text-base font-semibold ${metric === m ? "bg-brand-700 text-white" : "text-brand-800"}`}
            >
              {m === "visits" ? "Visits" : "Takings"}
            </button>
          ))}
        </div>
      </div>

      {/* What the selected bar means; the whole period when none is selected. */}
      <div className="mb-3 min-h-[3.5rem] rounded-xl bg-brand-50 px-4 py-2" aria-live="polite">
        {shown ? (
          <>
            <p className="text-sm font-medium text-brand-800">
              {shown.weekday}, {shown.label}
            </p>
            <p className="text-lg font-bold text-brand-950">
              {shown.visits} visit{shown.visits === 1 ? "" : "s"} · {rupees(shown.amount)}
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-brand-800">Tap a bar to see that day</p>
            <p className="text-lg font-bold text-brand-950">
              {totalVisits} visits · {rupees(totalAmount)} in total
            </p>
          </>
        )}
      </div>

      <div
        className="flex h-44 items-end gap-px sm:gap-1"
        onPointerLeave={() => setHover(null)}
        role="listbox"
        aria-label={metric === "visits" ? "Visits per day" : "Takings per day"}
      >
        {days.map((d, i) => {
          const v = value(d);
          const on = active === i;
          return (
            <button
              key={d.date}
              type="button"
              role="option"
              aria-selected={on}
              aria-label={`${d.weekday} ${d.label}: ${d.visits} visits, ${rupees(d.amount)}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
              onClick={() => setPicked(picked === i ? null : i)}
              onKeyDown={(e) => onKey(e, i)}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end focus-visible:outline-offset-0"
            >
              <span
                className={`block w-full rounded-t transition-all duration-300 ${
                  on ? "bg-brand-800" : active === null ? "bg-brand-500 group-hover:bg-brand-700" : "bg-brand-300"
                }`}
                style={{ height: `${(v / max) * 100}%`, minHeight: v ? 4 : 2 }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-sm text-zinc-500">
        <span>{days[0]?.label}</span>
        <span>{days[days.length - 1]?.label}</span>
      </div>
    </div>
  );
}
