"use client";

import { useActionState, useState } from "react";
import { Alert, Card, Field, buttonClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { IntakeForm } from "@/components/intake/intake-form";
import { checkTemplate } from "@/lib/forms/template-schema";
import type { FormTemplateV1 } from "@/lib/form-template.types";
import type { NoticeContext } from "@/lib/forms/text";
import type { FormState } from "@/lib/validation";
import { publishNewVersion } from "../actions";

/**
 * For now the form is edited as JSON (format described in supabase/README.md),
 * with a check and a live preview before publishing. A drag-and-drop builder
 * can come later; this keeps the first version small.
 */
export function FormEditor({
  templateId,
  name,
  json,
  nextVersion,
  today,
  business,
}: {
  templateId: string;
  name: string;
  json: string;
  nextVersion: number;
  today: string;
  business: NoticeContext;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(publishNewVersion.bind(null, templateId), {});
  const [text, setText] = useState(json);
  const [preview, setPreview] = useState<FormTemplateV1 | null>(() => {
    const c = checkTemplate(json);
    return c.ok ? c.template : null;
  });
  const [problems, setProblems] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  const check = () => {
    const c = checkTemplate(text);
    if (c.ok) {
      setProblems([]);
      setPreview(c.template);
      setPreviewKey((k) => k + 1);
    } else {
      setProblems(c.errors);
    }
  };

  return (
    <>
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Preview</h2>
          <span className="text-base text-zinc-500">This is what clients see. Nothing you enter here is saved.</span>
        </div>
        {preview ? (
          <div className="rounded-lg bg-zinc-50 p-4">
            <IntakeForm key={previewKey} schema={preview} business={business} branchName="Preview" mode="preview" today={today} />
          </div>
        ) : (
          <p className="text-base text-zinc-600">Fix the problems below to see a preview.</p>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Change the form</h2>
          {!editing && (
            <button type="button" className={buttonClass("secondary")} onClick={() => setEditing(true)}>
              Edit wording and questions
            </button>
          )}
        </div>
        {editing && (
          <form action={formAction} className="mt-4 space-y-4">
            <p className="text-base text-zinc-600">
              Edit the JSON below, tap <strong>Check and preview</strong>, then publish. Keep each question&apos;s
              <code className="mx-1 rounded bg-zinc-100 px-1">id</code>the same when you only change its wording, and
              never reuse an old id for a different question. If you change the privacy notice text, also change its
              <code className="mx-1 rounded bg-zinc-100 px-1">version</code>.
            </p>
            {state.error && (
              <Alert>
                <span className="whitespace-pre-line">{state.error}</span>
              </Alert>
            )}
            <Field label="Form name" name="name" defaultValue={name} required maxLength={80} errors={state.fieldErrors?.name} />
            <textarea
              name="schema"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              rows={24}
              className="w-full rounded-lg border border-zinc-300 p-3 font-mono text-base"
              aria-label="Form JSON"
            />
            {problems.length > 0 && (
              <Alert>
                <ul className="list-disc space-y-1 pl-4">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </Alert>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="button" className={buttonClass("secondary")} onClick={check}>
                Check and preview
              </button>
              <SubmitButton pendingText="Publishing…">Publish as version {nextVersion}</SubmitButton>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
