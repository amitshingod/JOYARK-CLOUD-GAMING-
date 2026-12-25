# Phase 1 Report — Security fixes (25 Dec 2026)

Login-gate A kept (guests see/download nothing). Budget ₹0.

## Done
- SQL migration: `supabase/migrations/20261225_phase1_security.sql`
  (idempotent, no table drops; backup step in header)
  - Trigger blocks non-admin status/owner/stats changes (self-approve hole)
  - Insert forces pending + zero stats
  - Approved app file/link/package change => back to pending
  - Storage: NO update policy (APK overwrite impossible), delete blocked
    for files used by approved apps
  - APK read only admin / file owner / APPROVED app's exact file
    (pending/rejected not downloadable)
  - Bucket limits: apks 50 MB + APK mime only; images 5 MB png/jpg/webp
  - user_roles table (clients cannot write), audit_logs (admin read only),
    Amit's two emails set super_admin by the migration itself
  - Reviews/bugs/reactions identity-spoofing closed; no own-app reviews;
    download counter approved-only + 1/user/hour anti-inflation
  - profiles no longer anon-readable; anon grants revoked
- Code: demo/seed fallback fully removed (no fake login/stats), honest
  signed-URL download (5 min, apk_path), image type/size validation,
  admin menu hidden for non-admins, CSP + security headers.
- Build PASS locally; pushed to GitHub main (2c0da6f); Vercel production
  deployment READY.

## NOT TESTED / pending
- Migration NOT yet run on live Supabase (needs SQL Editor run).
  Until it runs, DB holes are still open on the live project.
- Live attack tests (prompt tests 2/7/10 with real tokens) after migration.
- TOTP 2FA (aal2) not enforced yet — would lock admin out before enrolment;
  decide in Phase 3 with enrolment steps.
- Google OAuth public login still Testing-mode (earlier finding).
