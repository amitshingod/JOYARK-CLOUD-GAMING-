import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

// APK -> GitHub Release publisher (AMITKODE, 26 Dec 2026)
// Flow: browser uploads APK to Supabase private `quarantine` bucket (own folder),
// then this server route verifies login + role, downloads it, checks SHA-256,
// creates a GitHub Release in AMITKODE-APPS and uploads the APK as a release
// asset. The GitHub token lives ONLY in Vercel env (GITHUB_TOKEN) — it is
// never sent to the browser. Direct download then comes from GitHub's CDN,
// so Supabase/Vercel bandwidth stays free-tier safe.
export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://luvjvhemkzbqyrpjkqpa.supabase.co';
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const GH_TOKEN = process.env.GITHUB_TOKEN || '';
const GH_REPO = process.env.GITHUB_REPO || 'amitshingod/AMITKODE-APPS';
const MAX_BYTES = 50 * 1048576;

const json = (body: any, status = 200) => NextResponse.json(body, { status });
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'app';
const cleanVer = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || '1.0';

function gh(path: string, init: RequestInit = {}) {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'AMITKODE-Community-App-Store',
      ...(init.headers || {}),
    },
  });
}

// Public, secret-free readiness check for the publisher page.
export async function GET() {
  return json({ configured: Boolean(GH_TOKEN), repo: GH_REPO, maxMb: 50 });
}

export async function POST(req: NextRequest) {
  if (!GH_TOKEN) {
    return json({ error: 'GitHub setup haji pending chhe — admin e Vercel ma GITHUB_TOKEN nakhvu padshe (token chat ma moklvu nahi).' }, 503);
  }
  if (!SUPABASE_ANON) return json({ error: 'Server Supabase setup missing chhe.' }, 503);

  const auth = req.headers.get('authorization') || '';
  const jwt = auth.replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'Pehla login karo.' }, 401);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Request barabar nathi.' }, 400); }
  const { storagePath, appName, packageName, versionName, versionCode, sha256 } = body || {};

  if (!storagePath || typeof storagePath !== 'string' || storagePath.includes('..')) return json({ error: 'APK path khoto chhe.' }, 400);
  if (!appName || !packageName || !/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(packageName)) return json({ error: 'App naam / package naam khotu chhe.' }, 400);
  if (!/^[a-f0-9]{64}$/i.test(sha256 || '')) return json({ error: 'SHA-256 khotu chhe.' }, 400);
  const vc = Number(versionCode);
  if (!Number.isInteger(vc) || vc <= 0) return json({ error: 'Version code khoto chhe.' }, 400);

  // User-scoped Supabase client: every read below runs under the caller's RLS.
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await sb.auth.getUser(jwt);
  const user = userData?.user;
  if (userErr || !user) return json({ error: 'Login expire thayu — fari login karo.' }, 401);

  // Only own quarantine folder — nobody can publish someone else's file.
  if (!storagePath.startsWith(`${user.id}/`) || !/\.apk$/i.test(storagePath)) {
    return json({ error: 'Aa APK tamara account ma nathi.' }, 403);
  }

  // Role gate: publishing into Amit's GitHub repo is a trusted action.
  // Super Admin or admin-verified developer only (never any random signup).
  const [{ data: roles }, { data: profile }, { data: settings }] = await Promise.all([
    sb.from('user_roles').select('role').eq('user_id', user.id),
    sb.from('profiles').select('is_banned,verified_developer,is_verified').eq('id', user.id).maybeSingle(),
    sb.from('platform_settings').select('uploads_enabled,maintenance_mode').eq('id', 1).maybeSingle(),
  ]);
  const isSuper = (roles || []).some((r: any) => r.role === 'super_admin');
  const isVerified = Boolean((profile as any)?.verified_developer || (profile as any)?.is_verified);
  if ((profile as any)?.is_banned) return json({ error: 'Aa account banned chhe.' }, 403);
  if (!isSuper && !isVerified) {
    return json({ error: 'GitHub publish fakt Verified Developer / Super Admin mate chhe. Admin pase verify karavo, pachhi try karo.' }, 403);
  }
  if (!isSuper && settings && (settings.uploads_enabled === false || settings.maintenance_mode)) {
    return json({ error: 'Uploads atyare bandh chhe (maintenance).' }, 503);
  }

  // Download the exact file the browser inspected, verify integrity server-side.
  const { data: signed, error: signErr } = await sb.storage.from('quarantine').createSignedUrl(storagePath, 600);
  if (signErr || !signed?.signedUrl) return json({ error: 'APK quarantine ma malyu nahi — fari upload karo.' }, 404);
  const dl = await fetch(signed.signedUrl);
  if (!dl.ok) return json({ error: 'APK download fail thayu.' }, 502);
  const buf = Buffer.from(await dl.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX_BYTES) return json({ error: 'APK size 50 MB ni andar hovu joie.' }, 413);
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) return json({ error: 'Aa file APK (ZIP) nathi.' }, 400); // PK magic
  const actualSha = createHash('sha256').update(buf).digest('hex');
  if (actualSha !== String(sha256).toLowerCase()) {
    return json({ error: 'SHA-256 match nathi thatu — file badlai gayi chhe, fari upload karo.' }, 400);
  }

  const ver = cleanVer(String(versionName || '1.0'));
  const tag = `${slug(packageName)}-v${ver}-${vc}`;
  const assetName = `${slug(appName)}-v${ver}.apk`;
  const [owner, repo] = GH_REPO.split('/');

  // Idempotent: same tag + same file already published -> return its link.
  let release: any = null;
  const existing = await gh(`/repos/${owner}/${repo}/releases/tags/${encodeURIComponent(tag)}`);
  if (existing.ok) {
    release = await existing.json();
    const asset = (release.assets || []).find((a: any) => a.name === assetName);
    if (asset) {
      const digest = String(asset.digest || '').replace(/^sha256:/, '');
      if (digest && digest !== actualSha) {
        return json({ error: 'Aa version GitHub par biji file sathe chhe — versionCode vadhaari ne navo APK aapo.' }, 409);
      }
      return json({ ok: true, reused: true, tag, assetName, downloadUrl: asset.browser_download_url, releaseUrl: release.html_url, sha256: actualSha, sizeBytes: buf.length });
    }
  } else if (existing.status !== 404) {
    return json({ error: `GitHub check fail (${existing.status}) — token permission check karo.` }, 502);
  }

  if (!release) {
    const created = await gh(`/repos/${owner}/${repo}/releases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag_name: tag,
        name: `${appName} v${ver}`,
        body: [
          `**${appName}** v${ver} (${vc})`,
          `Package: \`${packageName}\``,
          `SHA-256: \`${actualSha}\``,
          '',
          'Published via Community App Store (AMITKODE). Manual review pending — auto malware scan thayu nathi (scan_unavailable).',
        ].join('\n'),
        draft: false,
        prerelease: false,
      }),
    });
    if (!created.ok) {
      const t = await created.text().catch(() => '');
      return json({ error: `GitHub Release banavvama fail (${created.status}). ${t.slice(0, 160)}` }, 502);
    }
    release = await created.json();
  }

  const uploadUrl = String(release.upload_url || '').replace(/\{\?name,label\}$/, '');
  const up = await fetch(`${uploadUrl}?name=${encodeURIComponent(assetName)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'AMITKODE-Community-App-Store',
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Length': String(buf.length),
    },
    body: buf as any,
  });
  if (!up.ok) {
    const t = await up.text().catch(() => '');
    return json({ error: `GitHub APK upload fail (${up.status}). ${t.slice(0, 160)}` }, 502);
  }
  const asset = await up.json();
  return json({
    ok: true, reused: false, tag, assetName,
    downloadUrl: asset.browser_download_url,
    releaseUrl: release.html_url,
    sha256: actualSha, sizeBytes: buf.length,
  });
}
