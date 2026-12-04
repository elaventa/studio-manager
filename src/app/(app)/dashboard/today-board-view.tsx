"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { backToWaiting, clientLeft, finishVisit, startWithArtist } from "./actions";

export type BoardVisit = {
  id: string;
  status: "checked_in" | "in_progress" | "completed";
  clientId: string | null;
  clientName: string;
  artistName: string | null;
  what: string | null;
  since: string;
  finishedAt: string | null;
  amount: number | null;
  formId: string | null;
};

type Artist = { id: string; name: string; here: boolean };

const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function TodayBoardView({
  waiting,
  working,
  finished,
  artists,
}: {
  waiting: BoardVisit[];
  working: BoardVisit[];
  finished: BoardVisit[];
  artists: Artist[];
}) {
  const [pickArtistFor, setPickArtistFor] = useState<BoardVisit | null>(null);
  const [finishFor, setFinishFor] = useState<BoardVisit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ error?: string }>, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (r.error) setError(r.error);
      else after?.();
    });

  const takings = finished.reduce((a, v) => a + (v.amount ?? 0), 0);

  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Column title="Waiting" hint="Form filled in. Tap Start when the artist begins." count={waiting.length} tone="amber">
          {waiting.length === 0 && <Empty>No one waiting.</Empty>}
          {waiting.map((v) => (
            <VisitCard key={v.id} v={v}>
              <button
                type="button"
                disabled={pending}
                onClick={() => setPickArtistFor(v)}
                className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-60"
              >
                Start
                <Icon name="back" className="h-5 w-5 rotate-180" />
              </button>
              <SmallLinks v={v} onLeft={() => run(() => clientLeft(v.id))} pending={pending} />
            </VisitCard>
          ))}
        </Column>

        <Column title="With artist" hint="Tap Finished when the work is done." count={working.length} tone="brand">
          {working.length === 0 && <Empty>No one with an artist.</Empty>}
          {working.map((v) => (
            <VisitCard key={v.id} v={v}>
              <button
                type="button"
                disabled={pending}
                onClick={() => setFinishFor(v)}
                className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-lg font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Icon name="check" className="h-6 w-6" />
                Finished
              </button>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <button type="button" disabled={pending} onClick={() => setPickArtistFor(v)} className="min-h-10 text-base text-zinc-600 underline">
                  Change artist
                </button>
                <button type="button" disabled={pending} onClick={() => run(() => backToWaiting(v.id))} className="min-h-10 text-base text-zinc-600 underline">
                  Back to waiting
                </button>
                <SmallLinks v={v} onLeft={() => run(() => clientLeft(v.id))} pending={pending} inline />
              </div>
            </VisitCard>
          ))}
        </Column>

        <Column
          title="Finished today"
          hint={finished.length ? `${rupees(takings)} taken today` : "Aftercare messages start the next day."}
          count={finished.length}
          tone="green"
        >
          {finished.length === 0 && <Empty>Nothing finished yet.</Empty>}
          {finished.map((v) => (
            <VisitCard key={v.id} v={v} compact />
          ))}
        </Column>
      </div>

      {pickArtistFor && (
        <Sheet title={`Who is doing ${pickArtistFor.clientName.split(" ")[0]}'s tattoo?`} onClose={() => setPickArtistFor(null)}>
          {artists.length === 0 ? (
            <p className="text-base text-zinc-600">
              No artists yet. Add them under <Link href="/settings/staff" className="underline">Settings → Staff</Link>.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {artists.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => startWithArtist(pickArtistFor.id, a.id), () => setPickArtistFor(null))}
                  className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-zinc-200 bg-white p-3 text-center hover:border-brand-500 hover:bg-brand-50 disabled:opacity-60"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-lg font-bold text-brand-800">
                    {initials(a.name)}
                  </span>
                  <span className="text-base font-semibold leading-tight">{a.name}</span>
                  {!a.here && <span className="text-sm text-zinc-500">other studio</span>}
                </button>
              ))}
            </div>
          )}
          {pending && <p className="mt-3 text-base text-zinc-600">Saving…</p>}
        </Sheet>
      )}

      {finishFor && (
        <FinishSheet
          v={finishFor}
          pending={pending}
          onClose={() => setFinishFor(null)}
          onFinish={(amount) => run(() => finishVisit(finishFor.id, amount), () => setFinishFor(null))}
        />
      )}
    </div>
  );
}

function Column({
  title,
  hint,
  count,
  tone,
  children,
}: {
  title: string;
  hint: string;
  count: number;
  tone: "amber" | "brand" | "green";
  children: React.ReactNode;
}) {
  const dot = { amber: "bg-amber-500", brand: "bg-brand-600", green: "bg-emerald-600" }[tone];
  return (
    <div className="rounded-2xl bg-white/60 p-3 ring-1 ring-zinc-200/80">
      <div className="mb-3 px-1">
        <p className="flex items-center gap-2 text-lg font-bold">
          <span className={`h-3 w-3 rounded-full ${dot}`} aria-hidden />
          {title}
          <span className="rounded-full bg-zinc-100 px-2 text-base font-semibold text-zinc-700">{count}</span>
        </p>
        <p className="text-sm text-zinc-600">{hint}</p>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function VisitCard({ v, children, compact }: { v: BoardVisit; children?: React.ReactNode; compact?: boolean }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-base font-bold text-brand-800" aria-hidden>
          {initials(v.clientName)}
        </span>
        <div className="min-w-0 flex-1">
          {v.clientId ? (
            <Link href={`/clients/${v.clientId}`} className="block truncate text-lg font-semibold hover:underline">
              {v.clientName}
            </Link>
          ) : (
            <p className="truncate text-lg font-semibold">{v.clientName}</p>
          )}
          <p className="text-sm text-zinc-600">
            {compact && v.finishedAt ? `Finished ${v.finishedAt}` : `Came in ${v.since}`}
            {v.artistName ? ` · ${v.artistName}` : ""}
            {compact && v.amount !== null ? ` · ${rupees(v.amount)}` : ""}
          </p>
          {v.what && !compact && <p className="truncate text-sm text-zinc-500">{v.what}</p>}
        </div>
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

function SmallLinks({ v, onLeft, pending, inline }: { v: BoardVisit; onLeft: () => void; pending: boolean; inline?: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const links = (
    <>
      {v.formId && v.clientId && (
        <Link href={`/clients/${v.clientId}/forms/${v.formId}`} className="min-h-10 text-base text-zinc-600 underline">
          See form
        </Link>
      )}
      {confirm ? (
        <span className="flex items-center gap-2 text-base">
          Client left?
          <button type="button" disabled={pending} onClick={onLeft} className="min-h-10 font-semibold text-red-700 underline">
            Yes, remove
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="min-h-10 text-zinc-600 underline">
            No
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="min-h-10 text-base text-zinc-600 underline">
          Client left
        </button>
      )}
    </>
  );
  return inline ? links : <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{links}</div>;
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="text-xl font-bold text-brand-950">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-2xl leading-none">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FinishSheet({
  v,
  pending,
  onClose,
  onFinish,
}: {
  v: BoardVisit;
  pending: boolean;
  onClose: () => void;
  onFinish: (amount: number | null) => void;
}) {
  const [value, setValue] = useState(v.amount !== null ? String(v.amount) : "");
  const amount = value.trim() === "" ? null : Number(value.replace(/[^\d.]/g, ""));
  return (
    <Sheet title={`${v.clientName.split(" ")[0]}'s tattoo is finished`} onClose={onClose}>
      <label htmlFor="finish-amount" className="mb-2 block text-lg font-semibold">
        How much did they pay?
      </label>
      <div className="flex items-center gap-2">
        <span className="text-2xl font-bold text-zinc-500">₹</span>
        <input
          id="finish-amount"
          inputMode="numeric"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0"
          className="min-h-14 w-full rounded-xl border-2 border-zinc-300 px-4 text-2xl font-bold focus:border-brand-600 focus:outline-none"
        />
      </div>
      <p className="mt-2 text-base text-zinc-600">The aftercare and review messages are set up for you.</p>
      <div className="mt-5 grid gap-3">
        <button
          type="button"
          disabled={pending || (amount !== null && !Number.isFinite(amount))}
          onClick={() => onFinish(amount)}
          className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-emerald-600 text-lg font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          <Icon name="check" className="h-6 w-6" />
          {pending ? "Saving…" : "Save and finish"}
        </button>
        <button type="button" disabled={pending} onClick={() => onFinish(null)} className="min-h-12 text-base text-zinc-600 underline">
          Finish without the amount
        </button>
      </div>
    </Sheet>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border-2 border-dashed border-zinc-200 px-4 py-6 text-center text-base text-zinc-500">{children}</p>;
}
