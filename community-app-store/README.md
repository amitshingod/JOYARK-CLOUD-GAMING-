# Community App Store — AMITKODE

Developers publish apps; community explores, downloads, tests, reviews and reports bugs.
Nova-Store-style pattern, original build: AMOLED black `#050505` + mint `#2EE59D`,
glassmorphism, Amit's 9 micro-interactions (Liquid Tabs, OTP Fusion, Reaction Dock,
Face ID Unlock, Liquid Rating, Split Confirm, Live Download, Dynamic Island, Magnetic Save).

Stack: Next.js 15 + TypeScript + Tailwind + Lucide + **Supabase** (Auth, Postgres, Storage, Realtime).
Cost: **₹0** (Supabase + Vercel free tiers).

Live: https://community-app-store-amitshingods-projects.vercel.app
Supabase project: `community-app-store` · ref `luvjvhemkzbqyrpjkqpa` · Mumbai (ap-south-1)
URL: https://luvjvhemkzbqyrpjkqpa.supabase.co

## Features
- 5-tab bottom nav: Home · Apps · Search · Categories · Menu (+ Publish, Saved, Admin, Help)
- Home: hero search, stats, Featured, category liquid tabs, Trending / Popular / New rails
- Search with popular chips, sort (Popular/Newest/Top Rated), categories with counts
- App detail: verified developer, stats, Download APK, screenshots, About, What's New,
  App Info, rating distribution, reviews, reactions, bug reports, share, save, more-by-developer
- Auth: Google OAuth + Email OTP (6-digit OTP Fusion UI, Face ID animation)
- Publish: APK + icon + screenshots upload to Supabase Storage (`apks`/`icons`/`screenshots`),
  or external download link; goes to admin approval queue
- Admin: approve/reject queue, bug reports (RLS: only `profiles.is_admin = true`)
- Real download counter (`increment_download` RPC + `downloads` rows), realtime updates

## Go-live: the exact remaining steps (key + SQL)
The code is fully wired. Until the anon key is set, the site honestly shows
"Supabase key pending — demo data" and uses seed data.

1. **Run the schema** — Supabase Dashboard → project `community-app-store` →
   **SQL Editor → New query** → paste all of `supabase/schema.sql` → **Run**.
   Creates tables (profiles, apps, reviews, bug_reports, downloads, saved_apps, reactions),
   RLS policies, storage buckets, realtime, download RPC, and seeds Amit's 3 real apps.
2. **Copy the anon key** — Supabase Dashboard → **Settings → API Keys** →
   copy the **publishable / anon** key (never the service-role key).
3. **Paste into Vercel** — Vercel project `community-app-store` → **Settings →
   Environment Variables** → add `NEXT_PUBLIC_SUPABASE_URL` =
   `https://luvjvhemkzbqyrpjkqpa.supabase.co` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` =
   *(the key from step 2)*, then **Deployments → Redeploy**.
4. **Enable Google login** — Supabase → **Authentication → Providers → Google** → enable
   (free Google OAuth client; redirect `https://luvjvhemkzbqyrpjkqpa.supabase.co/auth/v1/callback`).
   Email OTP works without extra setup. Add the Vercel URL under
   **Authentication → URL Configuration → Redirect URLs**.
5. **Make Amit admin** — log in once with `amitkode.dev@gmail.com`, then run in SQL Editor:
   `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'amitkode.dev@gmail.com');`

After step 3 the banner disappears and listings/reviews/downloads/publish are shared
real data for every visitor.

## Local dev
Copy `.env.example` to `.env.local`, fill the anon key, `npm install`, `npm run dev`.

Support: YouTube https://youtube.com/@oneshot_ytss · Instagram @amitkode.dev ·
YouTube @theamitkode · Telegram https://t.me/ai_to_make_master
