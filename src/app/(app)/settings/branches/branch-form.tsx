"use client";

import { useActionState } from "react";
import { Alert, Card, Checkbox, Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { OpeningHoursEditor } from "@/components/opening-hours-editor";
import type { Branch } from "@/lib/database.types";
import type { FormState, OpeningHours } from "@/lib/validation";

export function BranchForm({
  action,
  branch,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  branch?: Branch;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-6">
      {state.error && <Alert>{state.error}</Alert>}
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Branch name" name="name" required defaultValue={branch?.name} errors={e.name} />
          <Field label="Phone" name="phone" type="tel" defaultValue={branch?.phone ?? ""} errors={e.phone} />
          <Field label="Address" name="address" className="sm:col-span-2" defaultValue={branch?.address ?? ""} errors={e.address} />
          <Field
            label="Google review link"
            name="google_review_url"
            type="url"
            className="sm:col-span-2"
            placeholder="https://g.page/r/…/review"
            help="Google Business Profile > Ask for reviews > copy link. Each branch has its own."
            defaultValue={branch?.google_review_url ?? ""}
            errors={e.google_review_url}
          />
        </div>
      </Card>
      <Card>
        <OpeningHoursEditor
          name="opening_hours"
          defaultValue={(branch?.opening_hours ?? {}) as OpeningHours}
          error={e.opening_hours}
        />
      </Card>
      <Card>
        <Checkbox
          name="active"
          label="Branch is open"
          help="Switch off for a branch that has closed. Its history stays."
          defaultChecked={branch?.active ?? true}
        />
      </Card>
      <SubmitButton>{branch ? "Save changes" : "Add branch"}</SubmitButton>
    </form>
  );
}
