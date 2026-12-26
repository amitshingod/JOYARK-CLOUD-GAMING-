# AMITKODE App Publishing Workflow (Amit instruction, 25 Dec 2026)

Amit made Muse Super Admin. Standing rule: **fakt working + complete apps j upload karva.**
Incomplete/demo app store ma mukvi nahi; mukeli hoy to label/suspend karvu.

## Flow (darek navi app mate)

1. **Amit app aape** (APK / web link / source).
2. **Test karo** — real device/link par working chhe ke nahi, complete chhe ke nahi.
   Incomplete hoy to Amit ne sachchai kaho, upload NA karo.
3. **GitHub ma muko** — repo: `amitshingod/AMITKODE-APPS` (public).
   - APK mate **GitHub Release asset** vapro (repo ma binary commit nahi):
     tag `<app>-v<version>`, asset `<App>-release.apk`
     Direct link: `https://github.com/amitshingod/AMITKODE-APPS/releases/download/<tag>/<App>-release.apk`
   - Source code pan ej repo ma folder ma muko (secrets/keystore/password KADI nahi).
4. **Store ma upload** — login `amitkode.dev@gmail.com` (Super Admin) thi
   Community App Store ma app publish karo, `apk_url` = GitHub direct download link.
   `apk_path` khali rakho jethi download GitHub thi thay, Supabase thi nahi.
5. **Approve + verify** — admin approval pachhi fresh login thi download test karo,
   SHA-256 match karo.

## Scale / server safety (users vadhe to)

- APK download **GitHub CDN** thi thay chhe — Supabase free egress (5 GB/month)
  fakt data/login mate vapray chhe, etle downloads vadhe to pan server nahi tute.
- Supabase ma fakt: users, app list, reviews, counters. Vercel fakt website serve kare.
- Koi pan problem (link tute, quota, abuse) aave to Muse solve kare ane Amit ne report kare.
- Navi version: navo GitHub Release + store ma version/apk_url update;
  juni approved version tya sudhi live rahe jya sudhi navi approve na thay.

## Current catalog (25 Dec 2026 test)

| App | Status | Download |
|---|---|---|
| 8D Audio Engine v1.1 | APK ready (705 KB, SHA-256 `286111bb…dc7a`); Amit no phone retest (echo fix + YouTube Music) baaki | Haji landing page link; GitHub Release upload baaki |
| Island Survival | Web game live, controls Amit na phone par confirm baaki | Web link (APK nathi) |
| AI Audio Studio | **Incomplete** — AI backend offline chhe | Store ma chhe pan complete nathi; backend live thay tya sudhi promote na karvu / suspend vicharvu |

Store: https://community-app-store-amitshingods-projects.vercel.app (login-gate: guest ne apps dekhaata nathi)
Admin: https://community-app-store-amitshingods-projects.vercel.app/owner-control-secure

## Amit update 25 Dec 16:51
- Apps Amit gives: put in GitHub, repo PRIVATE, take direct download link, analyze APK, put in store website.
- His apps are his, safe, no malware expected - still analyze honestly.

## APK -> GitHub Publisher website (26 Dec 2026)
- Page: /apk-publisher (store Upload form mathi pan link chhe)
- Flow: login -> APK check (package/version/SHA-256) -> private quarantine upload
  -> server (/api/github-publish) role + SHA-256 verify -> GitHub Release asset
  in amitshingod/AMITKODE-APPS -> direct link sathe app store ma PENDING review.
- Safety: fakt Super Admin / Verified Developer; token fakt Vercel env GITHUB_TOKEN
  (fine-grained, fakt AMITKODE-APPS, Contents read/write); browser ma token kadi nahi.
  Auto-scan nathi (scan_unavailable) — admin approve pachhi j live.
- Setup pending hoy to page "GitHub setup pending" batave chhe; token nakhya pachhi
  Vercel redeploy jaruri.
