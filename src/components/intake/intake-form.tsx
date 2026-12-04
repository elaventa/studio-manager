"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormTemplateV1 } from "@/lib/form-template.types";
import { LANGUAGE_NAMES, formLanguages, noticeText, t, type NoticeContext } from "@/lib/forms/text";
import { computeVisibility, validateAnswers, type Draft } from "@/lib/forms/validate";
import { FieldInput } from "@/components/intake/field-input";
import { linkUploader, previewUploader } from "@/components/intake/uploads";

export type IntakeFormProps = {
  schema: FormTemplateV1;
  business: NoticeContext;
  branchName: string;
  /** kiosk: shared tablet, resets for the next client. qr: client's own phone. preview: nothing is saved. */
  mode: "kiosk" | "qr" | "preview";
  today: string;
  token?: string;
  templateVersionId?: string;
};

type Step = { kind: "notice" } | { kind: "section"; index: number } | { kind: "done" };

const KIOSK_RESET_SECONDS = 60;

/**
 * Wrapper that remounts the whole form for the next client on a shared
 * tablet, so nothing from the previous person (answers, photos, signature)
 * survives in memory.
 */
export function IntakeForm(props: IntakeFormProps) {
  const [round, setRound] = useState(0);
  return <IntakeFlow key={round} {...props} onRestart={() => setRound((r) => r + 1)} />;
}

function IntakeFlow({ schema, business, branchName, mode, today, token, templateVersionId, onRestart }: IntakeFormProps & { onRestart: () => void }) {
  const languages = formLanguages(schema);
  const [lang, setLang] = useState("en");
  const [step, setStep] = useState<Step>(schema.notice ? { kind: "notice" } : { kind: "section", index: 0 });
  const [draft, setDraft] = useState<Draft>(() => initialDraft(schema, today));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const ctx = useMemo(() => ({ today, audience: "client" as const }), [today]);
  const visibility = useMemo(() => computeVisibility(schema, draft, ctx), [schema, draft, ctx]);
  const sections = visibility.sections;
  const upload = useMemo(() => (mode === "preview" || !token ? previewUploader : linkUploader(token)), [mode, token]);

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const setAnswer = (id: string, value: unknown) => {
    setDraft((d) => ({ ...d, [id]: value }));
    if (errors[id]) {
      setErrors((e) => {
        const rest = { ...e };
        delete rest[id];
        return rest;
      });
    }
  };

  const showErrors = (errs: Record<string, string>) => {
    setErrors(errs);
    const first = Object.keys(errs)[0];
    document.getElementById(`field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const next = async () => {
    if (step.kind !== "section") return;
    const current = sections[step.index];
    const { errors: errs } = validateAnswers(schema, draft, ctx, current.section.id);
    if (Object.keys(errs).length) return showErrors(errs);
    if (step.index < sections.length - 1) {
      setStep({ kind: "section", index: step.index + 1 });
      scrollTop();
      return;
    }
    // Last section: check everything, then send.
    const all = validateAnswers(schema, draft, ctx);
    if (Object.keys(all.errors).length) {
      const firstBad = sections.findIndex((s) => s.fields.some((f) => all.errors[f.id]));
      setStep({ kind: "section", index: Math.max(0, firstBad) });
      return showErrors(all.errors);
    }
    await submit();
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (mode !== "preview") {
        const res = await fetch(`/api/intake/${token}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ template_version_id: templateVersionId, language: lang, answers: draft }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string; fieldErrors?: Record<string, string> };
        if (!res.ok) {
          if (body.fieldErrors) {
            const firstBad = sections.findIndex((s) => s.fields.some((f) => body.fieldErrors![f.id]));
            if (firstBad >= 0) setStep({ kind: "section", index: firstBad });
            setErrors(body.fieldErrors);
          }
          setSubmitError(body.error ?? "Could not send the form. Please try again.");
          return;
        }
      }
      setStep({ kind: "done" });
      scrollTop();
    } catch {
      setSubmitError("No connection. Check the Wi-Fi and tap Submit again.");
    } finally {
      setSubmitting(false);
    }
  };

  const title = t(schema.title, lang);

  return (
    <div ref={topRef} className="scroll-mt-4">
      <header className="mb-6">
        <p className="text-base text-zinc-500">
          {business.business_name} · {branchName}
        </p>
        <h1 className="text-2xl font-semibold text-zinc-900">{title}</h1>
        {languages.length > 1 && step.kind !== "done" && (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Language">
            {languages.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-full border px-3 py-1 text-base ${lang === l ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-300 bg-white"}`}
              >
                {LANGUAGE_NAMES[l] ?? l}
              </button>
            ))}
          </div>
        )}
      </header>

      {step.kind === "notice" && schema.notice && (
        <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">How we use your information</h2>
          <p className="whitespace-pre-line leading-relaxed text-zinc-800">{noticeText(schema, lang, business)}</p>
          <p className="text-base text-zinc-500">
            We keep it for: {schema.notice.retention}. Privacy notice version {schema.notice.version}.
          </p>
          <button
            type="button"
            onClick={() => {
              setStep({ kind: "section", index: 0 });
              scrollTop();
            }}
            className="min-h-14 w-full rounded-xl bg-brand-700 px-6 text-lg font-bold text-white sm:w-auto"
          >
            I have read this. Start the form
          </button>
        </section>
      )}

      {step.kind === "section" && sections[step.index] && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="mb-1 text-base text-zinc-500">
            Step {step.index + 1} of {sections.length}
          </p>
          <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full bg-brand-700 transition-all" style={{ width: `${((step.index + 1) / sections.length) * 100}%` }} />
          </div>
          {sections[step.index].section.title && (
            <h2 className="mt-4 text-2xl font-bold">{t(sections[step.index].section.title, lang)}</h2>
          )}
          {sections[step.index].section.description && (
            <p className="mt-1 text-zinc-600">{t(sections[step.index].section.description, lang)}</p>
          )}
          <div className="mt-5 space-y-6">
            {sections[step.index].fields.map((f) => (
              <FieldInput
                key={f.id}
                field={f}
                value={draft[f.id]}
                onChange={(v) => setAnswer(f.id, v)}
                error={errors[f.id]}
                lang={lang}
                today={today}
                upload={upload}
              />
            ))}
          </div>

          {submitError && (
            <p role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">
              {submitError}
            </p>
          )}

          <div className="mt-8 flex gap-3">
            {(step.index > 0 || schema.notice) && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setStep(step.index > 0 ? { kind: "section", index: step.index - 1 } : { kind: "notice" });
                  scrollTop();
                }}
                className="min-h-14 rounded-xl border-2 border-zinc-300 px-5 text-lg font-medium"
              >
                ← Back
              </button>
            )}
            <button
              type="button"
              onClick={next}
              disabled={submitting}
              className="min-h-14 flex-1 rounded-xl bg-brand-700 px-8 text-lg font-bold text-white disabled:opacity-60 sm:flex-none"
            >
              {step.index < sections.length - 1 ? "Next →" : submitting ? "Sending…" : mode === "preview" ? "Finish preview" : "Submit form ✓"}
            </button>
          </div>
        </section>
      )}

      {step.kind === "done" && <Done mode={mode} onRestart={onRestart} />}
    </div>
  );
}

function Done({ mode, onRestart }: { mode: IntakeFormProps["mode"]; onRestart: () => void }) {
  const [left, setLeft] = useState(KIOSK_RESET_SECONDS);

  // On a shared tablet, clear the form by itself if staff forget to.
  useEffect(() => {
    if (mode !== "kiosk") return;
    const timer = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [mode]);
  useEffect(() => {
    if (mode === "kiosk" && left <= 0) onRestart();
  }, [mode, left, onRestart]);

  return (
    <section className="rounded-xl border border-green-200 bg-green-50 p-6 text-center">
      <p className="text-4xl" aria-hidden>
        ✓
      </p>
      <h2 className="mt-2 text-xl font-semibold text-green-900">
        {mode === "preview" ? "Preview finished" : "Thank you, your form is saved"}
      </h2>
      {mode === "preview" && <p className="mt-2 text-green-900">This was a preview. Nothing was saved.</p>}
      {mode === "qr" && <p className="mt-2 text-green-900">You can close this page now.</p>}
      {mode === "kiosk" && (
        <>
          <p className="mt-2 text-green-900">Please hand the tablet back to the studio.</p>
          <button type="button" onClick={onRestart} className="mt-6 rounded-lg bg-brand-700 px-5 py-3 text-base font-medium text-white">
            Start the next client
          </button>
          <p className="mt-3 text-base text-green-800">Clears by itself in {Math.max(left, 0)} seconds.</p>
        </>
      )}
      {mode === "preview" && (
        <button type="button" onClick={onRestart} className="mt-6 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-base">
          Start again
        </button>
      )}
    </section>
  );
}

/** Pre-fill date fields that default to today. */
function initialDraft(schema: FormTemplateV1, today: string): Draft {
  const draft: Draft = {};
  for (const s of schema.sections) {
    for (const f of s.fields) if (f.type === "date" && f.default === "today") draft[f.id] = today;
  }
  return draft;
}
