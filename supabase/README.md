> **Where these files live in this repo:** `001_core_schema.sql` is `supabase/migrations/20261204000000_core_schema.sql`, `form-template.types.ts` is `src/lib/form-template.types.ts`, and the example form is `supabase/form-templates/form-template.tattoo-consent.v1.json`.

# Studio Manager database: design notes

Files in this folder:

| File | What it is |
| --- | --- |
| `001_core_schema.sql` | The migration: 14 tables, indexes, RLS policies, triggers, RPC functions, private storage buckets |
| `form-template.types.ts` | TypeScript types for the form template JSON and the answers JSON. Use them in Next.js |
| `form-template.tattoo-consent.v1.json` | A complete Prav Ink consent form that uses every field type |

I tested the migration on Postgres 16 with stand-ins for Supabase's `auth` and `storage` schemas. These checks passed: one business can't read or write another's rows, a manager can't promote anyone to owner, the answers column can't be read directly, a published form can't be edited, the plan's branch limit works, public intake is atomic, a completed visit creates its follow-up tasks, and erasure leaves the owner's totals unchanged. I have **not** run it on a real Supabase project yet, so treat your first run as the real test.

---

## 1. Set it up (Windows, Node 20)

1. In the Supabase dashboard, create a project in the **Mumbai (ap-south-1)** region.
2. To try it quickly, open **SQL Editor**, paste `001_core_schema.sql` and click Run.
3. For the real app, put it under version control in your Next.js folder:
   ```powershell
   npx supabase@latest login
   npx supabase@latest init
   npx supabase@latest link --project-ref <your-project-ref>
   npx supabase@latest migration new core_schema
   # paste the SQL into the new file under supabase\migrations\, then:
   npx supabase@latest db push
   npx supabase@latest gen types typescript --linked > src\lib\database.types.ts
   ```
4. Keep `SUPABASE_SERVICE_ROLE_KEY` only in server code (route handlers, server actions). Never put it in a `NEXT_PUBLIC_` variable.

**Cost note:** free Supabase projects pause after a week with no activity and have no daily backups. Move to Pro (about US$25 a month) before real client data goes in.

---

## 2. Tables

```
businesses ─┬─ branches ─────────────── intake_links (QR / kiosk token)
            ├─ members (owner | manager | staff, is_artist)
            ├─ client_field_defs
            ├─ clients ──┬─ visits ──┬─ follow_up_tasks ── follow_up_rules
            │            │           └─ form_submissions ── form_template_versions ── form_templates
            │            └─ files (signature, ID, photos → private bucket)
            └─ access_log (append-only)
```

| Table | Purpose | Notes |
| --- | --- | --- |
| `businesses` | The tenant | `plan` and `modules` change only from the server (Razorpay webhook), never from the browser |
| `branches` | Each studio | Has its own `google_review_url`; `opening_hours` is JSON |
| `members` | Staff and artists | `user_id` can be empty for an artist who never logs in |
| `client_field_defs` | Extra client fields per business | Uses the same JSON as a form field |
| `clients` | Client record | Extra fields go in `custom` (jsonb). Phone is stored E.164 (`+91…`) |
| `form_templates` / `form_template_versions` | Forms | A version is frozen once published |
| `intake_links` | Token behind a QR code or a tablet | `single_use` (one client) or `kiosk` (stays on the counter tablet) |
| `visits` | One sitting | `checked_in` → `completed`. Holds artist, service, amount |
| `form_submissions` | Signed answers | Never updated. Linked to the exact version signed |
| `files` | Metadata for each stored file | The file itself is in Storage |
| `follow_up_rules` | "Aftercare day 3", "Review on day 2" | Seeded for tattoo and piercing businesses; editable |
| `follow_up_tasks` | The daily list | Created automatically when a visit is completed |
| `access_log` | Who opened, downloaded, exported or erased what | Only owners can read it; nobody can edit it |

---

## 3. Why it's built this way

**`business_id` on every row plus RLS.** Every policy has the shape `business_id in (select private.my_business_ids())`. Wrapping the function in a `select` lets Postgres run it once per query instead of once per row, which [Supabase recommends](https://supabase.com/docs/guides/database/postgres/row-level-security-performance). The helper functions live in a `private` schema that the API doesn't expose.

**Composite foreign keys `(business_id, id)`.** RLS stops a user from *reading* another business's rows. It doesn't stop a buggy insert from linking business A's visit to business B's client. Foreign keys like `(business_id, client_id) → clients(business_id, id)` make that impossible in the database itself. In Oracle terms, it's the same trick as a composite parent key.

**Three roles, kept simple.** Owner: everything, including the access log and erasure. Manager: setup and erasure, and can manage staff (but can't create owners). Staff: clients, visits, forms and the follow-up list. *Guess:* all staff see clients from all branches, so a returning client is found anywhere. Restricting staff to their own branch is one extra policy condition if Prav wants that.

**Forms are versioned JSON, not tables of questions.** A consent form is a legal record, so it must always show the exact wording the client signed. `form_template_versions` freezes a version once published (a trigger blocks edits and deletes), and every submission points at its version. Answers are one jsonb object keyed by field id. Storing questions as rows (EAV) would make the builder and the reports much harder, with no benefit at this size.

**Client custom fields are jsonb too,** defined in `client_field_defs` with the same field JSON. That gives one renderer and one validator for both. A GIN index on `custom` keeps lookups like "Instagram handle = @anna" fast.

**The public form never talks to the database directly.** `anon` has no table access at all. The QR page is a Next.js route that uses the service role to call `get_intake_form(token)` and `submit_intake(...)`. `submit_intake` checks the token, finds or creates the client by phone number, opens a `checked_in` visit, saves the submission and files, and uses up a single-use link, all in one transaction. For a returning client it only fills empty fields, so a stranger on the kiosk can't overwrite a client's name.

**Reading consent answers is always logged.** Postgres can't log a SELECT, so column privileges do the work: signed-in users can read every column of `form_submissions` except `answers`. The only way to get answers is `open_submission(id)`, which writes to `access_log` first. One practical consequence: `select('*')` on that table returns a permission error, so list the columns you need.

**Files: private bucket, no browser access.** `storage.objects` gets no policies, so only the server can read or write. To show a photo, a route checks that the user can see the `files` row (RLS), calls `log_access(...)`, then returns a signed URL valid for 60 seconds. Uploads use `createSignedUploadUrl` under `<business_id>/...`. A check constraint stops a row from pointing outside its business's folder.

**Follow-ups are created by a trigger, not a nightly job.** When a visit becomes `completed`, a trigger creates one task per matching rule, with `due_date` worked out in the business's time zone (IST). The daily list is just:
```sql
select * from follow_up_tasks
where branch_id = $1 and status = 'pending' and due_date <= current_date;
```
So there's no cron to run or monitor for the MVP. The one-tap button is `https://wa.me/<phone without +>?text=<encoded message>`; the app fills the `{{placeholders}}` when it builds the link. Review and healed-photo rules have `requires_opt_in = true`, so they're only created for clients who ticked the WhatsApp box.

**Erasure keeps the numbers.** `erase_client(id)` deletes the client, their submissions, files and tasks, and clears visit notes. Visits stay, with no client attached, so the owner's visit counts and totals don't change. It returns the storage paths, and the server then deletes those files from the bucket.

**Plan limits are enforced in the database.** A trigger allows 1 active branch on Starter and 3 on the other plans. Users can't change their own `plan` column.

**Owner view.** `visit_stats_daily` is a `security_invoker` view (visits, completed and amount per day, branch and artist), so the caller's RLS still applies.

---

## 4. Form template format (v1)

The full types are in `form-template.types.ts`, and there's a complete example in `form-template.tattoo-consent.v1.json`.

```jsonc
{
  "format": 1,
  "title": { "en": "Tattoo consent", "hi": "…" },   // a plain string also works
  "notice": { "version": "2026-12-01", "text": {...}, "purposes": [...], "retention": "3 years after last visit" },
  "sections": [
    { "id": "health", "title": {...}, "show_if": {...}, "fields": [ /* fields */ ] }
  ]
}
```

Every field has: `id` (stable, snake_case, never reused), `type`, `label`, `help`, `required`, `show_if`, `maps_to`, `sensitivity` (`normal` | `health` | `id`), `staff_only`.

| Type | Extra settings | Answer stored as |
| --- | --- | --- |
| `paragraph` | `text` | (nothing; display only) |
| `text` | `max_length`, `pattern` | `"string"` |
| `textarea` | `max_length` | `"string"` |
| `number` | `min`, `max`, `step`, `unit` | `12` |
| `phone` | `default_country` | `"+919876543210"` |
| `email` | | `"a@b.com"` |
| `date` | `default: "today"`, `min`, `max` | `"2026-12-04"` |
| `date_of_birth` | `min_age`, `under_age: block \| require_guardian` | `"1999-05-01"` |
| `single_choice` | `options`, `display: radio \| dropdown \| buttons`, `allow_other` | `"instagram"` |
| `multi_choice` | `options`, `min`, `max`, `none_option`, `flag_if` | `["diabetes"]` |
| `yes_no` | `details_if`, `details_label`, `flag_if` | `{ "answer": true, "details": "latex" }` |
| `consent` | `statement`, `purpose: notice \| service \| marketing \| portfolio` | `{ "accepted": true, "at": "…" }` |
| `signature` | `signer: client \| guardian \| staff` | `{ "file_id": "…" }` |
| `photo` | `max_files`, `capture`, `file_kind` | `{ "file_ids": ["…"] }` |
| `id_document` | `accepted`, `capture_number: none \| last4 \| full`, `photo.sides` | `{ "doc_type": "passport", "number_last4": "4321", "file_ids": [...] }` |
| `body_area` | `multiple`, `allow_note`, `areas` | `{ "areas": ["left_forearm"], "note": "inner" }` |
| `staff_picker` | `filter.is_artist` | `"<members.id>"` |

- **`maps_to`** copies an answer onto the client or visit when the form is submitted: `client.full_name`, `client.phone`, `client.custom.instagram`, `client.whatsapp_opt_in`, `visit.artist_id`, `visit.service_type` and so on. The Next.js route does this mapping before it calls `submit_intake`.
- **`show_if`** supports `equals`, `in`, `not_empty` and `age_under` (for example, show the guardian section when `dob` is under 18).
- **`flag_if`** marks answers the artist must look at before starting, such as allergies or blood thinners. The app shows these as a red badge on the visit.
- **Validation** happens on the server: build a zod schema from the template, then validate. The database only checks that answers are a JSON object.
- **Changing a form:** copy the current version, edit, insert it as `version + 1`, set `published_at`, then point `form_templates.current_version_id` at it. Old submissions still show their old wording.

*Guess:* your brief names the form contents (name, contact, ID, health questions, signature, photo of the area) but no exact list of field types, so I built the list above from those. Tell me any type I've missed, such as a rating or a price field, and I'll add it.

---

## 5. Things I guessed (change any of them)

- One client per phone number per business (unique index). **Watch out:** if a parent and child share one phone, this blocks the second record. If that happens at Prav Ink, drop `clients_business_phone_uq` and match on phone plus name instead.
- Default follow-ups: aftercare on days 1, 3 and 7; review request on day 2; healed photo on day 30.
- Pilot plan allows 3 branches; a cancelled plan allows 0 and switches off the QR forms.
- Files up to 10 MB each, as JPEG, PNG, WebP, HEIC or PDF.
- A single-use QR link lasts 1 day by default.
- Staff can see every branch's clients.

## 6. Not in this migration (next steps)

- A `subscriptions` table for Razorpay (plan, status, Razorpay subscription id, webhook events). That belongs in the billing work.
- Rate limiting on the public QR routes (do it in Next.js middleware or with Upstash).
- A scheduled job that deletes data past its retention period. You need a retention decision first (see below).

## 7. Reuse for Vasool

The core tables don't depend on tattoos: `businesses` (with `modules = '{studio,vasool}'`), `branches`, `members`, `clients`, `client_field_defs`, `files`, `access_log`, and the follow-up rule and task engine. For Vasool you would add `invoices` and `payments`, add an `invoice_id` column to `follow_up_tasks`, add a `payment_reminder` purpose, and add a trigger on invoice due dates that works like the visit trigger. `visits`, `intake_links` and the consent forms stay studio-only.

---

## 8. Needs a lawyer (DPDP Act 2023 and related rules)

This is not legal advice. The DPDP Rules were notified in November 2025, and most duties take effect about 18 months later (around May 2027), but check the current dates ([summary](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)). Get these confirmed before the first paying customer:

1. **Who is responsible for what.** The studio is most likely the *Data Fiduciary* and you are its *Data Processor*. Your terms of service need a data processing agreement covering security, breach notice, deletion and sub-processors (Supabase, Vercel, the WhatsApp provider).
2. **Aadhaar.** Private businesses are restricted in collecting and storing Aadhaar numbers. The template only accepts *masked* Aadhaar and stores the last 4 digits by default. Confirm whether even a photo of a masked Aadhaar is acceptable, or whether to drop Aadhaar entirely.
3. **Clients under 18.** DPDP requires verifiable consent from a parent for children's data, and there may be local rules on tattooing minors. The form has a guardian section; a lawyer should confirm whether that is enough, or whether studios should simply refuse under-18s.
4. **Retention period.** The notice says "3 years after your last visit", which is a placeholder. The real period depends on what consent records a studio may need to keep for disputes, weighed against DPDP's rule to delete data once its purpose is served.
5. **Log retention and breach notice.** As I read the Rules, access logs must be kept for at least a year, and breaches must be reported to the Data Protection Board (within 72 hours) and to affected clients. `access_log` has no automatic deletion, which covers the first part; you'd still need a written breach procedure.
6. **WhatsApp review requests count as marketing.** They're behind a separate, optional opt-in. Confirm the wording, and that aftercare messages count as part of the service.
7. **Access from Kuwait.** The data is stored in India (Mumbai), but you'd be viewing and administering it from Kuwait. Check that this is fine under the cross-border transfer rules, and under your contract with the studio.
8. **Notice wording** in the template is a draft. A lawyer should approve the final text in English and in each language you show.
