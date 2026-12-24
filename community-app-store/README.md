# Community App Store — AMITKODE

Developers upload apps; community explores, downloads, tests, reviews and reports bugs.
AMOLED black #050505 + mint #2EE59D, glassmorphism, spring micro-interactions (Amit's 9 samples:
Liquid Tabs, OTP Fusion, Reaction Dock, Face ID Unlock, Liquid Rating, Split Confirm,
Live Download, Dynamic Island notifications, Magnetic Save).

Stack: Next.js 15 + TypeScript + Tailwind + Lucide. Supabase-ready data layer (`lib/data.ts`).

## Status (honest)
- v1 UI fully functional with demo/local data (localStorage): browse, search, categories,
  app detail, liquid ratings + reviews, reactions, bug reports, upload form, profile,
  admin approval queue, demo Face ID / OTP login.
- Real listings: 8D Audio Engine, Island Survival, AI Audio Studio (live links).
  Other listings are clearly demo seed data.
- NOT yet real: Supabase auth/database/storage, real APK hosting, multi-user data.
  Next step: create Supabase project, tables apps/reviews/bug_reports/profiles,
  RLS policies, storage bucket for APKs/icons, swap seed arrays for queries.

Support: YouTube https://youtube.com/@oneshot_ytss · Instagram @amitkode.dev · YouTube @theamitkode · Telegram https://t.me/ai_to_make_master
