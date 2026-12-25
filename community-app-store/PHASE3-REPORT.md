# Phase 3 Report — Super Admin dashboard (25 Dec 2026)

Login-gate A kept. Budget ₹0. No fake data.

## Done
- Route `/owner-control-secure`: no data fetched until signed-in user is
  verified admin (`profiles.is_admin` or `user_roles` super_admin).
  Everyone else (guest or non-admin) sees a plain 404 screen.
  Honest limit: auth session lives in browser storage (supabase-js), so
  the server returns the app shell (HTTP 200) and the client renders 404;
  real protection is Supabase RLS + guard triggers, not the hidden URL.
- Tabs: Overview (users/developers/downloads/published/pending/suspended/
  rejected/suspicious/malicious/bugs/alerts/APK size, recent uploads +
  sign-ups, storage warning), Approval Center (full scan report:
  package/version/API/SHA-256/cert/high-risk/permissions/developer
  explanation, approve with mandatory reason for suspicious, malicious
  blocked, reject with reason), Applications (search + status filter,
  feature/unfeature, suspend = instant takedown, restore, re-review,
  delete with confirm), Users (roles, app counts, verified-developer
  badge toggle, ban/unban with reason — banned developer's apps hidden
  by RLS, self-ban blocked in UI), Alerts (security center, severity,
  mark reviewed), Bugs (Fixed/Closed), Audit logs (read-only),
  Settings (uploads on/off, maintenance mode, Google-registration flag,
  categories, TOTP 2FA enrolment with QR + verify).
- Store enforcement: featured app shown first on home; maintenance mode
  and banned account show full-screen notice to non-admins; uploads-off
  blocks submit UI and DB insert; Menu links to Super Admin dashboard
  for admins only.
- SQL `supabase/migrations/20261225_phase3_admin.sql` (idempotent):
  featured + rejection_reason, is_banned/ban_reason/verified_developer,
  platform_settings + security_alerts tables (admin-only RLS), alert
  triggers (high-risk upload, suspicious/malicious, suspend), featured/
  ban/verified admin-only guard triggers, banned-developer apps hidden
  policy, uploads-off + banned insert blocks, profile audit trigger,
  `admin_overview()` RPC (raises for non-admin).
- Graceful pre-SQL state: if Phase 3 SQL not run yet, dashboard shows an
  honest banner and apps/users/audit keep working; settings/alerts wait.

## Evidence
| Check | Result |
|---|---|
| Next build (types) | PASS — / and /owner-control-secure routes |
| SQL syntax (pglast, 45 statements) | PASS |
| Local server / + /owner-control-secure | PASS — both 200 shell, gate renders client-side |
| GitHub push main | see parent report |
| Vercel production | see parent report |
| Phase 3 SQL on live Supabase | NOT TESTED — SQL Editor run baaki (phase3_ok) |
| Live admin login → dashboard actions | NOT TESTED (SQL + Amit login pachhi) |
| TOTP enforcement (aal2) | NOT DONE — enrolment ready; enforce after Amit enrols, else lockout risk |
| Telegram alerts | NOT DONE — bot token joie; in-app alerts ready |
| Google developer verification | NOT DONE — flag only, API/billing risk (₹0 rule) |
