"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { MESSAGE_LANGUAGES, type MessageLanguage } from "@/lib/follow-ups/messages";
import { Badge, Card, buttonClass } from "@/components/ui";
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
          <p className="font-medium">
            <Link href={`/clients/${item.clientId}`} className="hover:underline">{item.clientName}</Link>{" "}
            <Badge tone={item.overdue ? "amber" : "zinc"}>{item.due}</Badge>
          </p>
          <p className="text-sm text-zinc-600">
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
                className={`rounded-full border px-2.5 py-0.5 text-xs ${msg.lang === l.code ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mt-3 whitespace-pre-line rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-800">{msg.text}</p>

      {item.problem && <p className="mt-2 text-sm text-amber-800">{item.problem}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {msg.link && (
          <a
            href={msg.link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpened(true)}
            className="inline-flex items-center justify-center rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            Open WhatsApp
          </a>
        )}
        <button type="button" disabled={pending} onClick={() => mark("sent")} className={buttonClass(opened ? "primary" : "secondary")}>
          {pending ? "Saving…" : "Mark sent"}
        </button>
        <button type="button" disabled={pending} onClick={() => mark("skipped")} className="px-2 text-sm text-zinc-600 underline">
          Skip
        </button>
      </div>
    </Card>
  );
}

export function OptedOutNotice({ taskIds }: { taskIds: string[] }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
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
      <ul className="divide-y divide-zinc-100 text-sm">
        {items.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 py-2">
            <span>
              {d.clientName} · {d.ruleName} <Badge tone={d.status === "sent" ? "green" : "zinc"}>{d.status === "sent" ? "Sent" : "Skipped"}</Badge>
            </span>
            <button type="button" disabled={pending} onClick={() => start(async () => void (await reopenFollowUp(d.id)))} className="text-xs text-zinc-500 underline">
              Undo
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
