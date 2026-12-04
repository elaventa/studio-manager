# Studio Manager (starter app)

Next.js 16 + Supabase. This first slice covers:

- Sign up, sign in, sign out, forgot password, set password
- Onboarding: creates the business (tenant), makes you the owner, adds your first branch and the default follow-up rules
- **Branches**: add and edit, opening hours, Google review link per branch, open/closed
- **Staff and artists**: add and edit, roles (owner, manager, staff), artist flag, main branch, and an email invite for people who need to sign in

It is built on the schema in `supabase/migrations/20261204000000_core_schema.sql` (the same file as `database/001_core_schema.sql` in the project files).

---

## 1. Install the tools (Windows, once)

Open **PowerShell** and run:

```powershell
winget install OpenJS.NodeJS.LTS     # current LTS (Node 24). Node 22 also works.
winget install Git.Git
```

Close and reopen PowerShell, then check:

```powershell
node -v    # v22.x or v24.x
npm -v
```

If you installed Node 20 with the Node installer, the command above upgrades it. If you use **nvm-windows**: `nvm install lts` then `nvm use lts`.

## 2. Create the Supabase project

1. Go to <https://supabase.com/dashboard> and click **New project**.
2. Region: **South Asia (Mumbai)**. Save the database password in your password manager.
3. When it's ready, open **Project Settings > API Keys** and copy:
   - the **Project URL**
   - the **Publishable key** (`sb_publishable_…`)
   - the **Secret key** (`sb_secret_…`). This one bypasses all security: server only, never commit it.

## 3. Get the code running

Unzip `studio-manager.zip` to, for example, `C:\dev\studio-manager`, then:

```powershell
cd C:\dev\studio-manager
npm install
copy .env.example .env.local
notepad .env.local          # paste the URL and the two keys
```

## 4. Load the database schema

Pick one.

**A. Quickest:** Supabase dashboard > **SQL Editor** > New query > paste the whole of
`supabase\migrations\20261204000000_core_schema.sql` > **Run**.

**B. Better (keeps migrations in git):**

```powershell
npx supabase@latest login
npx supabase@latest init                 # say No to the VS Code / Deno questions
npx supabase@latest link --project-ref YOUR-PROJECT-REF
npx supabase@latest db push              # runs everything in supabase\migrations
```

Then generate the real TypeScript types (they replace the hand-written stand-in):

```powershell
npx supabase@latest gen types typescript --linked | Out-File -Encoding utf8 src\lib\database.types.ts
```

(Use `Out-File -Encoding utf8` rather than `>`: Windows PowerShell 5 writes `>` output as UTF-16, which breaks the build.)

## 5. Auth settings in Supabase (important)

**Authentication > URL Configuration**

- Site URL: `http://localhost:3000` (change it to your real domain when you deploy)
- Redirect URLs: add `http://localhost:3000/**`, and later `https://your-domain/**`

**Authentication > Emails > Templates.** In these three templates, replace the `{{ .ConfirmationURL }}` link with one that comes back to the app's `/auth/confirm` route:

| Template | Link |
| --- | --- |
| Confirm signup | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/onboarding` |
| Invite user | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password` |
| Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/set-password` |

For example, the Invite user template:

```html
<h2>You've been added to a studio team on Studio Manager</h2>
<p>Hi {{ .Data.display_name }},</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password">Accept the invite and choose a password</a></p>
```

**Email sending (before the Prav Ink pilot).** Supabase's built-in email only sends to members of your own Supabase team, and only a few an hour. For real staff invites, set up custom SMTP under **Authentication > Emails > SMTP Settings**. [Resend](https://resend.com) or Brevo have free tiers that are plenty at this size. While you're testing alone, the built-in one is fine.

## 6. Run it

```powershell
npm run dev
```

Open <http://localhost:3000>, click **Create an account**, confirm your email, and you'll land on onboarding.

Other commands:

```powershell
npm run build       # production build + type check (run before every deploy)
npm run lint
```

## 7. Test checklist

1. Sign up, confirm the email, finish onboarding. You should see the dashboard.
2. **Branches**: add two more branches (Prav Ink has 3). Try a 4th: you should get the plan-limit message. Set opening hours and a review link.
3. **Staff**: add an artist with no login. Add a manager and send them an invite (use a second email you own).
4. Open the invite email and choose a password. As the manager, check you can edit staff but can't make anyone an owner.
5. Sign up a third account and create a different business. It must see none of Prav Ink's branches or staff.

---

## How the code is organised

```
src/
  proxy.ts                    Runs before every request: refreshes the session, sends signed-out users to /login
  lib/
    supabase/server.ts        Supabase client acting as the signed-in user (RLS applies)
    supabase/client.ts        The same, for the browser
    supabase/admin.ts         Secret-key client. Bypasses RLS. Only use after a permission check
    supabase/proxy.ts         Session refresh logic used by proxy.ts
    auth.ts                   getUser / getMember / requireRole: the only way pages learn who's signed in
    validation.ts             zod schemas for every form, phone cleanup (+91…), opening hours
    database.types.ts         Table types (replace with the generated file, see step 4)
    form-template.types.ts    Consent form JSON types, for the next slice
  components/                 Small UI pieces and the opening hours editor
  app/
    (auth)/                   login, signup, forgot-password
    auth/                     confirm (email links), set-password, signout
    onboarding/               create business + first branch
    (app)/                    signed-in area: dashboard, settings/branches, settings/staff
supabase/migrations/          the schema
```

**Rules to keep as the app grows**

- Pages and actions get the business from `getMember()`, never from a form field or the URL. RLS in the database checks again.
- Never `select('*')` on `form_submissions`: the `answers` column is locked. Read answers with `rpc('open_submission')`, which logs the access.
- `SUPABASE_SECRET_KEY` is only used through `src/lib/supabase/admin.ts`, and only after a normal RLS query has shown the user is allowed.
- Next 16 has **Cache Components** on. Anything that reads the signed-in user sits inside `<Suspense>` (every page here shows the pattern). Don't put tenant data in a `"use cache"` function: a mistake there could show one studio's data to another.

## Known gaps (deliberate, for later slices)

- Logo upload, a business settings page (name, privacy contact), and a business switcher for someone in two businesses.
- Inviting an email that already has an account shows a message instead of linking it.
- Onboarding isn't one transaction: if adding the first branch fails, you're sent to "Add branch" to finish.
- Not yet: consent forms and QR intake, clients, follow-up list, owner view, Razorpay.

## Deploying (later)

Vercel's free Hobby plan is for non-commercial use only, so the paid product needs **Vercel Pro (US$20/month)**, or another host. Set the same four environment variables there, set `NEXT_PUBLIC_SITE_URL` to the real domain, and add that domain to Supabase's Redirect URLs. Move Supabase to Pro (about US$25/month, with daily backups) before real client data goes in.
