# Putting Studio Manager online (Vercel)

About 20 minutes. You need: a Vercel account, your Supabase project, and this folder.

> **Plan:** Vercel's free Hobby plan is for personal, non-commercial use. It is fine for testing and demos.
> Before real clients use it (the Prav pilot) or anyone pays, move to Vercel Pro (about US$20/month).

## 0. Before you start

- In Supabase > SQL Editor, run every file in `supabase/migrations/` that you haven't run yet (003 and 004).
- `npm run build` should finish without errors.

## 1. Deploy from this folder (no GitHub needed)

```powershell
npx vercel login
npx vercel link            # create a new project, e.g. "studio-manager"; keep the defaults
```

Add the four settings (Vercel asks for each value; paste it from `.env.local`). Run each line once for `production`:

```powershell
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
npx vercel env add SUPABASE_SECRET_KEY production
npx vercel env add NEXT_PUBLIC_SITE_URL production
```

For `NEXT_PUBLIC_SITE_URL` enter the address Vercel gives the project, e.g. `https://studio-manager.vercel.app`
(no slash at the end). Then:

```powershell
npx vercel --prod
```

It prints the live address when it's done. Later updates: commit as usual, then run `npx vercel --prod` again.

`vercel.json` puts the server in Mumbai (`bom1`), next to the Supabase database, so pages load fast.

## 2. Tell Supabase about the new address

Supabase > **Authentication > URL Configuration**:

- **Site URL:** `https://studio-manager.vercel.app` (your address)
- **Redirect URLs:** add `https://studio-manager.vercel.app/**` (keep the localhost one for development)

The email templates use `{{ .SiteURL }}`, so invite and password-reset emails now point to the live site.

## 3. Check it

1. Open the address on your phone and sign in (or use the demo login from `demo-login.local.txt`).
2. New client > On their own phone > scan the QR with a second phone and fill in the form.
3. It appears under Waiting on Home on both phones. Tap Start, pick an artist, then Finished.
4. Messages > a message > Send on WhatsApp opens WhatsApp.
5. Settings > Text size and display works.

## Good to know

- The secret key is stored in Vercel's encrypted settings, never in the code. Don't put it anywhere else.
- Photo upload with the phone camera needs HTTPS, which the Vercel address has.
- Email (staff invites, password reset) still uses Supabase's built-in sender, which only delivers to your own
  team and a few per hour. Set up Resend or Brevo (free) under Supabase > Authentication > Emails > SMTP before the pilot.
- No rate limiting on the public form routes yet; add it before the pilot goes public.
