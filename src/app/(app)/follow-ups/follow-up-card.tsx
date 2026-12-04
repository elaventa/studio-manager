"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { MESSAGE_LANGUAGES, type MessageLanguage } from "@/lib/follow-ups/messages";
import { Badge, Card, buttonClass } from "@/components/ui";
import { Icon } from "@/components/icons";
import { markFollowUps, reopenFollowUp } from "./actions";

export type FollowUpItem = {
  id: string;
  clientId: string;
  clientName: string;
  phone: string | null;
  purpose: string;
  ruleName: string;
  due: string;
  overdue: boolean;
  visitDate: string | null;
  messages: { lang: MessageLanguage; text: string; link: string | null }[];
  problem: string | null;
};

// The language staff last picked is remembered on this device and shared by
// every card on the page.
const LANG_KEY = "followups.lang";
const listeners = new Set<() => void>();
let memoryLang: MessageLanguage | null = null;

function readLang(): MessageLanguage {
  if (memoryLang) return memoryLang;
  try {
    const v = window.localStorage.getItem(LANG_KEY);
    if (v === "en" || v === "hi" || v === "ml") return v;
  } catch {
    /* private mode */
  }
  return "en";
}

function writeLang(l: MessageLanguage) {
  memoryLang = l;
  try {
    window.localStorage.setItem(LANG_KEY, l);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

function useLang() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    readLang,
    () => "en" as MessageLanguage,
  );
}

export function FollowUpCard({ item }: { item: FollowUpItem }) {
  const lang = useLang();
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const msg = item.messages.find((m) => m.lang === lang) ?? item.messages[0];

  const choose = writeLang;

  const mark = (status: "sent" | "skipped") =>
    start(async () => {
      const r = await markFollowUps([item.id], status);
      if (r.error) setError(r.error);
    });

  return (
    <Card className={item.overdue ? "border-amber-300" : ""}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold">
            <Link href={`/clients/${item.clientId}`} className="hover:underline">{item.clientName}</Link>{" "}
            <Badge tone={item.overdue ? "amber" : "zinc"}>{item.due}</Badge>
          </p>
          <p className="text-base text-zinc-600">
            {item.ruleName}
            {item.visitDate ? ` · visit ${item.visitDate}` : ""}
            {item.phone ? ` · ${item.phone}` : ""}
          </p>
        </div>
        {item.messages.length > 1 && (
          <div className="flex gap-1" role="group" aria-label="Message language">
            {MESSAGE_LANGUAGES.filter((l) => item.messages.some((m) => m.lang === l.code)).map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => choose(l.code)}
                aria-pressed={msg.lang === l.code}
                className={`rounded-full border-2 px-3 py-1.5 text-base font-medium ${msg.lang === l.code ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-300"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mt-3 whitespace-pre-line rounded-lg bg-zinc-50 px-3 py-2 text-base text-zinc-800 [overflow-wrap:anywhere]">{msg.text}</p>

      {item.problem && <p className="mt-2 text-base font-medium text-amber-800">⚠ {item.problem}</p>}
      {error && <p className="mt-2 text-base text-red-700">{error}</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
        {msg.link ? (
          <a
            href={msg.link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpened(true)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-lg font-bold text-white hover:bg-green-700"
          >
            <Icon name="whatsapp" className="h-7 w-7" />
            {opened ? "Open WhatsApp again" : "Send on WhatsApp"}
          </a>
        ) : (
          <span />
        )}
        <button type="button" disabled={pending} onClick={() => mark("sent")} className={buttonClass(opened ? "primary" : "secondary") + " min-h-14 text-lg"}>
          <Icon name="check" className="h-6 w-6" />
          {pending ? "Saving…" : "Done, sent"}
        </button>
        <button type="button" disabled={pending} onClick={() => mark("skipped")} className="min-h-12 px-3 text-base text-zinc-600 underline">
          Not needed
        </button>
      </div>
      {opened && !pending && <p className="mt-2 text-base font-medium text-zinc-700">Sent it? Tap “Done, sent”.</p>}
    </Card>
  );
}

export function OptedOutNotice({ taskIds }: { taskIds: string[] }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-base text-zinc-700">
      <span>
        {taskIds.length} review or healed-photo message{taskIds.length > 1 ? "s are" : " is"} hidden because the client
        withdrew WhatsApp consent.
      </span>
      <button type="button" disabled={pending} onClick={() => start(async () => void (await markFollowUps(taskIds, "skipped")))} className="underline">
        {pending ? "Clearing…" : "Clear them"}
      </button>
    </div>
  );
}

export function DoneList({ items }: { items: { id: string; clientName: string; ruleName: string; status: "sent" | "skipped" }[] }) {
  const [pending, start] = useTransition();
  return (
    <Card>
      <h2 className="mb-2 font-semibold">Done today</h2>
      <ul className="divide-y divide-zinc-100 text-base">
        {items.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 py-2">
            <span>
              {d.clientName} · {d.ruleName} <Badge tone={d.status === "sent" ? "green" : "zinc"}>{d.status === "sent" ? "Sent" : "Skipped"}</Badge>
            </span>
            <button type="button" disabled={pending} onClick={() => start(async () => void (await reopenFollowUp(d.id)))} className="text-sm text-zinc-500 underline">
              Undo
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
