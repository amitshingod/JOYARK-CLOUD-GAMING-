# Phase 4 Report — Store/developer features + legal pages (25 Dec 2026)

Login-gate A kept. Budget ₹0. No fake data.

## Done
- Legal pages (public, Google OAuth branding mate pan kaam na):
  `/privacy`, `/terms`, `/developer-agreement`, `/content-policy`,
  `/grievance` — sachchai: manual review, auto-scan nathi, "100% safe"
  nahi, contact amitkode.dev@gmail.com + Telegram. Links footer,
  guest gate ane upload agreement ma.
- Report app: darek app page par Report button — malware / fake /
  copyright / broken / inappropriate / other + detail. DB: potana app
  ne report nahi, divas ma 5 reports, duplicate open report block,
  3+ malware reports par Super Admin ne critical alert.
- Wishlist: Saved Apps nu naam Wishlist/Saved; follow developer button
  app page par (potana app par nahi).
- Notifications: bell ma real list + unread count + "badha read".
  Trigger-written only (client forge nahi kari shake): app
  approve/reject/suspend, navo review, navo bug report.
- Helpful votes review par; developer potana app na review ne reply
  aapi shake (DB policy: fakt app owner).
- Developer dashboard (Profile ma): downloads bar + rating, bug inbox,
  submissions timeline status + rejection reason + resubmit hint.
- Upload: Developer Agreement + Content Policy checkbox farjiyat
  (acceptance time profile ma save), What's New / Changelog field,
  app page par changelog dekhaay chhe.
- PWA: manifest (standalone, AMOLED, logo icons) + service worker.
  SW fakt static assets cache kare chhe — private pages, API, Supabase
  ane downloads kyaarey cache nahi.
- SQL `supabase/migrations/20261225_phase4_store_features.sql`
  (idempotent): app_reports, follows, notifications, review_helpful,
  review_replies, apps.changelog, profiles.developer_agreement_at,
  RLS + grants badha par, rate-limit/duplicate triggers.
- Graceful pre-SQL state: SQL run na thayu hoy to report/follow/helpful
  "setup haji pending chhe" kahe chhe, kai tuttu nathi.

## Evidence
| Check | Result |
|---|---|
| Next build (types) | PASS — /, legal 5, manifest, owner routes |
| Local server /, legal, manifest, sw.js | PASS — badha 200 |
| SQL syntax (pglast, 61 statements) | PASS |
| GitHub push main | see commit in parent report |
| Vercel production | see parent report |
| Phase 4 SQL on live Supabase | NOT TESTED — SQL Editor run baaki (phase4_ok) |
| Live report/follow/notification flow | NOT TESTED (SQL + login pachhi) |
| PWA install prompt phone par | NOT TESTED (Amit na phone par check) |
| Web push / QR / language switch | NOT DONE — optional, Amit ne puchhvu baaki |
