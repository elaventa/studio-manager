"use client";

import { useActionState } from "react";
import { Alert, Card, Checkbox, Field, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { Branch, Member, Role } from "@/lib/database.types";
import { ROLES, type FormState } from "@/lib/validation";

export function MemberForm({
  action,
  member,
  branches,
  myRole,
  isSelf = false,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  member?: Member;
  branches: Pick<Branch, "id" | "name">[];
  myRole: Role;
  isSelf?: boolean;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  const e = state.fieldErrors ?? {};
  // Managers can only hand out the staff role.
  const roleOptions = ROLES.filter((r) => myRole === "owner" || r.value === "staff");
  const roleHelp = ROLES.map((r) => `${r.label}: ${r.help}.`).join(" ");

  return (
    <form action={formAction} className="space-y-6">
      {state.error && <Alert>{state.error}</Alert>}
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" name="display_name" required defaultValue={member?.display_name} errors={e.display_name} />
          <Field label="Phone" name="phone" type="tel" defaultValue={member?.phone ?? ""} errors={e.phone} />
          <Select
            label="Role"
            name="role"
            options={roleOptions}
            defaultValue={member?.role ?? "staff"}
            help={roleHelp}
            errors={e.role}
            disabled={isSelf}
          />
          <Select
            label="Main branch"
            name="default_branch_id"
            options={[{ value: "", label: "Any branch" }, ...branches.map((b) => ({ value: b.id, label: b.name }))]}
            defaultValue={member?.default_branch_id ?? ""}
            errors={e.default_branch_id}
          />
          {/* A disabled select isn't submitted, so send the current role instead. */}
          {isSelf && <input type="hidden" name="role" value={member?.role} />}
        </div>
      </Card>
      <Card className="space-y-4">
        <Checkbox
          name="is_artist"
          label="Artist"
          help="Shows in the artist picker on consent forms and in the owner view"
          defaultChecked={member?.is_artist ?? true}
        />
        <Checkbox
          name="active"
          label="Active"
          help="Switch off when someone leaves. They can't sign in, but their visit history stays."
          defaultChecked={member?.active ?? true}
          disabled={isSelf}
        />
        {isSelf && <input type="hidden" name="active" value="on" />}
      </Card>
      <SubmitButton>{member ? "Save changes" : "Add to team"}</SubmitButton>
    </form>
  );
}
