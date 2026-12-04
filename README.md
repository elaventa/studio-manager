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

## Consent forms (tablet and QR)

**One-time setup**

1. Supabase > **SQL Editor** > paste `supabase/migrations/20261204120000_intake_submit_v2.sql` > **Run**. (Or `npx supabase@latest db push` if you linked the CLI.)
2. Generate the real types, so the code checks against your actual database:

   ```powershell
   npx supabase@latest gen types typescript --linked | Out-File -Encoding utf8 src\lib\database.types.ts
   npm run typecheck
   ```

**Try it**

1. **Forms** > *Add the tattoo consent form*. You'll see a live preview. *Edit wording and questions* lets you change the JSON and publish a new version (old signed forms keep their wording).
2. **Check-in** > pick the branch and form:
   - *Open on this tablet*: the form opens full screen. After each client it clears itself (60 seconds, or *Start the next client*). The link works all day.
   - *Show a QR code*: the client scans it and fills it in on their own phone. Works once, for 24 hours. There's also a *Send on WhatsApp* button.
3. Submitting creates (or finds, by phone number) the client, opens a *checked in* visit, saves the signed answers, and links the signature and photos. It shows under *Recent forms* on Check-in.

**Testing the QR code on your phone.** `localhost` only works on the PC. Put the phone on the same Wi-Fi, set `NEXT_PUBLIC_SITE_URL=http://<your PC's IP>:3000` in `.env.local` (find the IP with `ipconfig`), add `allowedDevOrigins: ["<your PC's IP>"]` to `next.config.ts`, and restart `npm run dev`. Camera capture needs HTTPS on most phones, so photo upload may only offer the gallery until the app is deployed.

**How it's protected**

- The form page and its two API routes need no login: the 48-character link token is the key. They use the secret key only after checking the token, and every answer is validated again on the server against the published template.
- Photos and signatures go straight from the browser to the private `client-files` bucket through one-time signed upload URLs, into a folder for that link. The submit route and `submit_intake()` both refuse files from any other folder.
- The consent record stores the notice version, language, time, which consents were ticked or declined, the guardian's name for under-18s, the browser and a keyed hash of the IP address (not the IP itself). A full Aadhaar number is never stored, even if a form asks for it.
- The form's address is kept out of Referer headers, search engines and caches.

**Not yet:** staff-only questions (artist, session date) are hidden on the client's form; staff will fill them on the visit, in the client records step. Uploads from abandoned forms stay in the bucket until a clean-up job is added. There is no rate limiting on the public routes yet (add it before going public).

## Follow-ups and the client Pass

**Follow-ups** (menu: Follow-ups). Marking a visit *Completed* creates its messages: aftercare on days 1, 3 and 7, a review request on day 2 and a healed-photo reminder on day 30. Each day the list shows what's due or overdue for one branch. Pick English, Hindi or Malayalam, tap **Open WhatsApp** (the message is pre-written for that client's number), send it, then **Mark sent** or **Skip**. *Undo* puts one back.

- Review and healed-photo messages need the client's WhatsApp consent (the optional tick on the consent form). If a client withdraws it (client page > Edit > *Stop review and healed-photo messages*), those messages disappear from the list.
- A review request needs the branch's Google review link (Branches).
- The Hindi and Malayalam wording is in `src/lib/follow-ups/messages.ts`. Have a native speaker at the studio check it before real clients get it.

**Client Pass.** Every aftercare message ends with a private link to the client's own page: their visits, the aftercare steps (in their language) and their photos. Staff can also send it from the client's page. It shows no health answers, ID or signatures.

- The link is a signed token (client id + expiry, checked with a key derived from `SUPABASE_SECRET_KEY`). It works for 90 days; each new message carries a fresh one. Changing the secret key ends all existing Pass links.
- Every view of the Pass and of each photo is written to the access log.
- Erasing the client ends the Pass immediately.

## Demo data

`node scripts/seed-demo.mjs` creates a made-up business, **Sunset Ink Studio (Demo)**: 3 studios, 4 artists, about 50 clients, two months of visits with signed consent forms, and WhatsApp follow-ups (past ones sent, today's waiting). It writes an owner login and a front-desk staff login to `demo-login.local.txt` (git-ignored). Phone numbers are fake on purpose (+91 1…, and the UK 07700 900xxx range kept for films), so WhatsApp buttons reach nobody. To recreate it, delete the demo first with the SQL at the top of the script.

## Known gaps (deliberate, for later slices)

- Logo upload, a business settings page (name, privacy contact), and a business switcher for someone in two businesses.
- Inviting an email that already has an account shows a message instead of linking it.
- Onboarding isn't one transaction: if adding the first branch fails, you're sent to "Add branch" to finish.
- Not yet: owner view, self sign-up, Razorpay.

## Deploying (later)

Vercel's free Hobby plan is for non-commercial use only, so the paid product needs **Vercel Pro (US$20/month)**, or another host. Set the same four environment variables there, set `NEXT_PUBLIC_SITE_URL` to the real domain, and add that domain to Supabase's Redirect URLs. Move Supabase to Pro (about US$25/month, with daily backups) before real client data goes in.
