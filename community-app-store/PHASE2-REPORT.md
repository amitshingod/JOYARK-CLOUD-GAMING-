# Phase 2 Report — APK pipeline (25 Dec 2026)

Login-gate A kept. Budget ₹0. No fake scan.

## Done
- `lib/apk.ts` browser-side APK inspection (no paid lib):
  ZIP structure + zip-bomb limits (entries/uncompressed/ratio), real
  AndroidManifest.xml binary parse (package, versionCode/Name, min/target
  SDK, permissions, services/receivers + their permissions), split-APK /
  AAB / unsigned rejection, debuggable rejection, SHA-256 of file,
  APK Signing Block v2 detection + signing certificate SHA-256,
  high-risk permission flags (SMS, call log, accessibility, device admin,
  overlay, install packages, notification listener, contacts, location,
  mic, camera).
- Upload form: APK checked on select, report card shown, package/version/
  size auto-filled, high-risk needs written explanation, upload goes to
  private `quarantine` bucket (unique path, no overwrite), metadata saved.
- SQL `supabase/migrations/20261225_phase2_apk_pipeline.sql` (idempotent):
  inspection columns, scan_status flow, suspended status, one approved
  app per package (unique index), package-clash + version-code-increase
  + 3 submissions/day triggers, client forced to
  scan_status='scan_unavailable', malicious never approvable, suspicious
  needs written reason, quarantine bucket + policies (approved-only read).
- Admin queue shows package/version code/scan status/SHA/high-risk/
  permissions. App page shows permissions, Android version, SHA-256 and
  honest "manual review (auto-scan nathi)".

## Evidence
| Check | Result |
|---|---|
| Parser on real 8D release APK | PASS — com.amit.audio8d v1.1 (2), API 29–34, 7 permissions, RECORD_AUDIO high-risk, SHA-256 + cert SHA-256 extracted, v2 signature |
| Parser on debug APK | PASS — different cert SHA-256 detected |
| SQL syntax (pglast, 30 statements) | PASS |
| Next build | PASS |
| Migration on live Supabase | NOT TESTED — SQL Editor run baaki (phase2_ok) |
| Live upload → quarantine → approve → download | NOT TESTED (migration pachhi) |
| VirusTotal | NOT DONE — optional, free key joie to pachhi; tya sudhi scan_unavailable |
| Google developer verification API | NOT DONE — billing/API key risk, ₹0 rule |
| ClamAV worker | NOT DONE — free VM nathi |

Until Phase 2 SQL runs live, uploads fall back to the old `apks` bucket
and old insert shape (pending + manual review) — nothing breaks, and the
UI says safety setup is pending.
