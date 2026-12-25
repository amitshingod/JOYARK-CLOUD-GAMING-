# Community App Store — Phase 0 Audit (Upgrade Prompt v2)

Date: 25 Dec 2026 · Audit only, **no code changes made** · Budget ₹0
Sources read: prompt v2 file, `app/page.tsx` (793 lines), `lib/supabase.ts`, `lib/data.ts`, `app/layout.tsx`, `supabase/schema.sql`, `package.json`, `next.config.mjs`, `.env.example`.
Live DB/Vercel state was **not** re-verified in this audit (no tokens used) — anything about the live project is marked NOT TESTED.

## 1. Architecture (as it actually is)

- **One single client page.** `app/page.tsx` is `'use client'`, all views (home/apps/search/categories/menu/upload/profile/admin/detail/login/saved) are React state in that one file. There is **no backend**: no API routes, no server actions, no middleware, no `/owner-control-secure` route.
- Browser talks **directly to Supabase** (PostgREST + Storage + Realtime) with the anon/publishable key (`lib/supabase.ts`). RLS is therefore the *only* security layer.
- Stack: Next.js `^15.5.9`, React `19.0.0`, `@supabase/supabase-js ^2.121.0`, Tailwind 3.4, lucide-react. Design AMOLED `#050505` / mint `#2EE59D` as required.
- Auth: Google OAuth + Email OTP (`signInWithOAuth`, `signInWithOtp`). No password signup, so prompt's "Confirm email ON + owner signs up" flow does not exist as written.
- Tables: `profiles` (with `is_admin` boolean), `apps`, `reviews`, `bug_reports`, `downloads`, `saved_apps`, `reactions`. RLS enabled on all 7. 19 policies.
- Storage buckets: `apks` private, `icons`/`screenshots` public. Upload goes browser → Storage directly, path `<user_id>/<timestamp>-<filename>`, `upsert:false`. Download: client parses `apk_url`, calls `createSignedUrl(path, 3600)`.
- Download counter: `increment_download` SECURITY DEFINER RPC, anon revoked, authenticated granted.
- Rating sync trigger on reviews. Profile auto-create trigger on signup. Realtime on apps/reviews/bug_reports.
- **Demo fallback:** if `NEXT_PUBLIC_SUPABASE_ANON_KEY` is missing, the app silently becomes a localStorage demo with fake login, fake admin approval, and invented stats from `lib/data.ts` (e.g. rating 4.8 / "1.2K" downloads). This breaks prompt rule "no fake buttons/demo statistics" if env ever goes missing in production.
- No secret/service-role key anywhere in repo (grep: clean). `.env.example` has only public vars. ✅

## 2. Security holes by severity

### CRITICAL
1. **Developer can self-approve their own app via REST.** Policy `"apps owner update"` allows owner UPDATE with only `owner_id = auth.uid()` in USING/WITH CHECK — no column restriction. With their own token a developer can `PATCH apps set status='approved'` (also `downloads_count`, `rating`, `ratings_count`, `apk_url`). This defeats admin approval completely. Prompt §3/§9-test-2: **FAIL (by code reading)**.
2. **Approved APK can be swapped after approval.** Storage policy `"store files own update"` lets the owner UPDATE/overwrite their own objects in `apks`. Approve a clean APK, then overwrite the same path with anything — signed URL keeps serving it. No hash is recorded anywhere, so nothing detects it. Prompt §4/§9-test-7: **FAIL**.
3. **Any logged-in user can download any APK in the bucket, including pending/rejected.** Storage read policy: `bucket_id='apks' and auth.role()='authenticated'` — no check that the app is approved or that the file belongs to an approved app. Path knowledge is the only barrier, and paths are `<uid>/<timestamp>-<original filename>` (guessable-ish, and leaked via `apk_url` to the owner/admin views). Prompt §9-test-10: **FAIL**.

### HIGH
4. **No column protection on insert either.** `"apps owner insert"` forces `status='pending'` ✅ but a developer can insert with `rating=5, ratings_count=9999, downloads_count=1000000`. Fake stats at birth.
5. **External `apk_url` is arbitrary https.** Upload form accepts any `https://` link instead of a file; nothing is scanned, hashed, or checked. Seed apps themselves are external links. Approval = trusting a URL that can change content later.
6. **No APK validation at all.** Only client-side checks: `.apk` extension + 50 MB (UI only). Bucket has **no `file_size_limit`, no `allowed_mime_types`** in schema, so REST upload bypasses the 50 MB limit (prompt's "200 MB mismatch" is actually "50 MB UI vs unlimited bucket"). No package name uniqueness, no signature/cert, no version-code, no permissions, no scan — entire prompt §4 pipeline is missing.
7. **Admin = `profiles.is_admin` boolean, no 2FA, no audit log.** No `user_roles` table, no aal2 check anywhere, no audit/alert tables. One compromised admin Google account = full store control, silently. Whether Amit's `is_admin` was ever set true is **NOT TESTED** (schema only has it commented out).
8. **Bug report / reaction identity spoofing.** `bug_reports` insert `with check (true)` — `user_id` can be anyone's; update policy `with check (true)` lets reporter/app-owner/admin rewrite any column incl. `app_id`, `user_id`. `reactions` insert `with check (true)`, no unique constraint — unlimited fake reactions as anyone.

### MEDIUM
9. **Reviews:** own-write policy is correct, but a developer **can review their own app** (prompt forbids), `user_name` is free text (impersonate "AMITKODE"), no rate limit.
10. **Download counter inflation:** `increment_download` works for pending/rejected apps too, unlimited calls per user. Stats are therefore not trustworthy.
11. **`profiles` readable by anon** (`using (true)`, no `to` clause) — display names, bios, websites, `is_admin` flag of everyone are public. No email exposed ✅, but admin accounts are enumerable.
12. **Images:** `accept="image/*"` includes SVG; public buckets with no mime restriction → stored SVG/HTML content on the Supabase domain. No size limit on icons/screenshots.
13. **No security headers/CSP** (`next.config.mjs` is empty), no Turnstile/CAPTCHA, no rate limits anywhere (signup, upload, review, report, download), no custom SMTP (built-in sender limits OTP), Google OAuth app still in **Testing** mode (only 2 test users can Google-login — from earlier session, NOT TESTED today).
14. **Schema not safely re-runnable:** `alter publication supabase_realtime add table ...` errors on second run, despite header claiming idempotent. No explicit table GRANTs (relies on Supabase defaults; prompt §1 says new tables need explicit GRANTs).
15. **Admin UI is not hidden:** every logged-in user sees "Admin Approval" menu row and can open the admin view (approve buttons hidden for non-admins, and RLS blocks the update for non-owners — but combined with hole #1, an owner doesn't need the button). No 404-protected owner route.

### LOW
16. Signed URL lifetime 1 hour (prompt wants short-lived). Download "progress" bar is fake UI animation (code comment admits it) — prompt bans fake progress.
17. `handle_new_user` trusts `raw_user_meta_data` for display name/avatar (user-editable, cosmetic only).
18. Next 15.5.9 / React 19.0.0 — whether these are the latest patched releases: **NOT TESTED** (no registry check in this audit); Phase 1 should verify/upgrade per prompt §1.

## 3. Missing vs prompt (not holes, just absent)

- Roles system (Super Admin / Developer / User / Guest), Developer Agreement, verified badge, suspend/ban, takedown, featured flag.
- Whole APK pipeline: quarantine bucket, hash, manifest/permissions, cert, package ownership, update rules, Google developer verification, VirusTotal/ClamAV, scan statuses.
- Super Admin dashboard `/owner-control-secure`, Security Center, alerts (DB + Realtime + Telegram), audit logs, analytics, storage/egress meter, backup script.
- Store features: helpful votes, comments (only reviews+reactions exist — prompt §0 wrongly lists comments/helpful votes/follow as existing), follow developer/app, wishlist (=saved exists ✅), version history, changelog, report-app flow, PWA, Privacy/Terms/Developer Agreement/Content Policy/Grievance pages.
- Abuse: Turnstile, DB rate limits, 3 submissions/day, text/link sanitization, CSP.

## 4. Conflicts needing Amit's decision

1. **⚠️ Guest access conflict (main one):** Prompt §2 says *"Guest: browses, searches, downloads approved apps and reports problems without an account."* But Amit's own instruction on 25 Dec 2026 was the opposite — **login-gate: published apps hidden until login** — and the current code+RLS implement the login-gate. Both cannot be true. This changes RLS, storage policy, download route and the Instagram-ad funnel.
2. **Prompt assumes password signup + Confirm email;** current auth is Google + Email OTP only. Super Admin 2FA (TOTP/aal2) works with both, but "owner signs up and verifies email" wording must adapt.
3. **Prompt §0 claims existing features that don't exist** (comments, helpful votes, follow). Keep-as-is rule applies to what actually exists.
4. **₹0 vs prompt suggestions:** Cloudflare R2 "may ask for a payment method"; VirusTotal free API non-commercial only + file sharing disclosure; ClamAV needs a separate always-on worker (no free always-on VM guaranteed); Google Developer ID API may need billing. Each needs a yes/no before Phase 2.
5. **External-link apps:** seed apps (8D Audio Engine etc.) are website links, not APKs. Prompt pipeline assumes APK files. Keep link-apps allowed, or APK-only?

## 5. Test evidence (Phase 0 = static audit only)

| Check | Result | Evidence |
|---|---|---|
| RLS enabled on all tables | PASS | `enable row level security` ×7 in schema.sql |
| Login-gate on apps read | PASS (code) | policy `to authenticated`, approved/owner/admin only |
| Insert forces pending | PASS (code) | `with check (owner_id=auth.uid() and status='pending')` |
| Developer cannot self-approve (prompt test 2) | **FAIL** | owner UPDATE policy has no status/column restriction |
| APK overwrite blocked (test 7) | **FAIL** | storage own-update policy exists |
| Unapproved APK not downloadable (test 10) | **FAIL** | apks read = any authenticated |
| Secret key absent from repo (test 13, repo part) | PASS | grep clean; only NEXT_PUBLIC_ vars |
| Secret key absent from client bundle | NOT TESTED | build output not searched |
| Live DB policies = schema.sql | NOT TESTED | no DB access used in audit |
| Amit is_admin set | NOT TESTED | only commented SQL in schema |
| Google login for public users | NOT TESTED | OAuth was in Testing mode earlier |
| Attack tests 1,3–6,8,9,11,12,14,15 | NOT TESTED | need role tokens; Phase 5 |

## 6. Questions for Amit (multiple choice)

**Q1. Guest access — kayo rule final?**
A) Login-gate rakho (apps fakt login pachhi — tamaro 25 Dec no order) · B) Prompt mujab guest browse+download open karo · C) Guest browse kare, download mate login

**Q2. App type:** A) Fakt APK file j (scan thashe) · B) APK + website link banne (link par "not scanned" warning) · C) Hal purtu link, pachhi APK-only

**Q3. Malware scan (₹0):** A) VirusTotal free (file security vendors sathe share thashe, developer ne kahvu padshe) · B) Scan vagar, fakt manual review + "SCAN_UNAVAILABLE" label · C) ClamAV mate free worker shodhvu (mahenat, guarantee nahi)

**Q4. Storage:** A) Supabase j (5 GB egress ≈ 100 mota downloads/month) · B) Cloudflare R2 try karvu (card magi shake) · C) Hal Supabase, limit najik aave tyare nakki

**Q5. Super Admin 2FA:** A) Ha, TOTP compulsory (phone khovay to recovery steps aapis) · B) Fakt Google account security par bharoso

**Q6. Telegram alerts:** A) Ha, bot banavis (tamare BotFather ma 1 step karvo padshe) · B) Fakt dashboard ma alerts

**Q7. Phase 1 order confirm:** backup → package upgrade → roles+RLS+column protection (holes #1–#4 bandh) → 2FA. A) Barabar, continue · B) Pehla fakt critical holes bandh karo, baaki pachhi

## 7. Recommendation

Do **not** promote the store publicly (Instagram ad) until Critical holes #1–#3 are closed — any developer can currently self-approve and swap APKs. Phase 1 as scoped in the prompt fixes exactly these. Everything in the prompt is achievable at ₹0 except possibly R2 (card) and a ClamAV worker; VirusTotal free tier is enough at current scale if Amit accepts file-sharing disclosure.
