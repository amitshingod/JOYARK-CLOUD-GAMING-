'use client';
import { useEffect, useState } from 'react';
import { Github, Upload, ShieldCheck, Check, Copy, ExternalLink, Loader2, AlertTriangle, ChevronLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { inspectApk, highRiskLabel, ApkReport } from '../../lib/apk';
import { CATEGORIES } from '../../lib/data';

const sb = supabase();
const input = 'w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35 min-w-0';

export default function ApkPublisher() {
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<'super' | 'verified' | 'none' | 'loading'>('loading');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [repo, setRepo] = useState('amitshingod/AMITKODE-APPS');
  const [f, setF] = useState({ name: '', tagline: '', description: '', category: 'Tools', developer: '', changelog: '' });
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<ApkReport | null>(null);
  const [riskWhy, setRiskWhy] = useState('');
  const [agree, setAgree] = useState(false);
  const [step, setStep] = useState(0); // 0 idle, 1 quarantine, 2 github, 3 store, 4 done
  const [err, setErr] = useState('');
  const [result, setResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/github-publish').then(r => r.json()).then(d => { setConfigured(Boolean(d.configured)); if (d.repo) setRepo(d.repo); }).catch(() => setConfigured(false));
    if (!sb) { setRole('none'); return; }
    sb.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user || null;
      setUser(u);
      if (!u) { setRole('none'); return; }
      const [{ data: roles }, { data: profile }] = await Promise.all([
        sb.from('user_roles').select('role').eq('user_id', u.id),
        sb.from('profiles').select('verified_developer,is_verified,display_name,developer_name').eq('id', u.id).maybeSingle(),
      ]);
      if ((roles || []).some((r: any) => r.role === 'super_admin')) setRole('super');
      else if ((profile as any)?.verified_developer || (profile as any)?.is_verified) setRole('verified');
      else setRole('none');
      const dev = (profile as any)?.developer_name || (profile as any)?.display_name || '';
      if (dev) setF(x => ({ ...x, developer: dev }));
    });
  }, []);

  const pick = async (fl: File | null) => {
    setFile(fl); setInfo(null); setErr(''); setResult(null);
    if (!fl) return;
    if (!/\.apk$/i.test(fl.name)) { setErr('Fakt .apk file j chalshe.'); return; }
    if (fl.size > 50 * 1048576) { setErr('APK 50 MB thi moto chhe (free limit).'); return; }
    try {
      const r = await inspectApk(fl);
      if (r.debuggable) { setErr('Aa debug build chhe — signed release APK aapo.'); return; }
      if (!r.signatureV2) { setErr('APK signed nathi (v2 signature malyu nahi) — signed release APK aapo.'); return; }
      setInfo(r);
      if (!f.name) setF(x => ({ ...x, name: fl.name.replace(/\.apk$/i, '').replace(/[-_]+/g, ' ') }));
    } catch (e: any) { setErr(e?.message || 'APK check fail thayu.'); }
  };

  const publish = async () => {
    setErr(''); setResult(null);
    if (!sb || !user) { setErr('Pehla store ma login karo.'); return; }
    if (!configured) { setErr('GitHub setup haji pending chhe — admin ne kaho.'); return; }
    if (!f.name.trim() || !f.tagline.trim()) { setErr('App naam ane tagline jaruri chhe.'); return; }
    if (!file || !info) { setErr('APK pasand karo ane check puru thava do.'); return; }
    if (info.highRisk.length && riskWhy.trim().length < 10) { setErr('High-risk permission mate karan lakho (10+ akshar).'); return; }
    if (!agree) { setErr('Developer Agreement manjoor karo pela.'); return; }
    try {
      // 1) Private quarantine upload (own folder, RLS protected)
      setStep(1);
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`;
      const up = await sb.storage.from('quarantine').upload(path, file, { upsert: false });
      if (up.error) throw up.error;

      // 2) Server: verify role + SHA-256, publish GitHub Release, return direct link
      setStep(2);
      const { data: sess } = await sb.auth.getSession();
      const res = await fetch('/api/github-publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token || ''}` },
        body: JSON.stringify({ storagePath: path, appName: f.name.trim(), packageName: info.packageName, versionName: info.versionName, versionCode: info.versionCode, sha256: info.sha256 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'GitHub publish fail thayu.');

      // 3) Store ma pending app — direct GitHub link sathe (download GitHub CDN thi)
      setStep(3);
      const row = {
        owner_id: user.id, name: f.name.trim(), developer: f.developer.trim() || 'Developer',
        category: f.category, tagline: f.tagline.trim(), description: f.description.trim() || f.tagline.trim(),
        icon: '📱', icon_url: '', color: '#2EE59D', version: info.versionName,
        size: (info.sizeBytes / 1048576).toFixed(1) + ' MB', package_name: info.packageName,
        apk_url: data.downloadUrl, apk_path: '', tags: [f.category], status: 'pending',
        screenshots: ['Preview'], screenshot_urls: [],
        version_code: info.versionCode, min_sdk: info.minSdk, target_sdk: info.targetSdk,
        permissions: info.permissions, high_risk: info.highRisk, risk_explanation: riskWhy.trim(),
        apk_sha256: info.sha256, cert_sha256: info.certSha256, apk_size_bytes: info.sizeBytes,
        apk_bucket: 'github', scan_status: 'scan_unavailable', changelog: f.changelog.trim(),
      };
      const ins = await sb.from('apps').insert(row);
      if (ins.error) throw new Error('GitHub link bani gayi pan store ma nakhta fail: ' + ins.error.message + ' — link niche chhe, admin ne aapo.');
      setResult(data); setStep(4);
    } catch (e: any) {
      setErr(e?.message || 'Publish fail thayu.'); setStep(0);
    }
  };

  const steps = ['APK check', 'Private upload', 'GitHub Release', 'Store ma pending'];
  return (
    <main className="min-h-screen max-w-md mx-auto px-4 pt-6 pb-16">
      <a href="/" className="inline-flex items-center gap-1 text-white/55 font-bold text-sm"><ChevronLeft className="w-4 h-4" /> Store</a>
      <div className="rise mt-4">
        <div className="w-16 h-16 rounded-[22px] bg-[#2EE59D] grid place-items-center glow"><Github className="w-9 h-9 text-black" /></div>
        <h1 className="font-black text-2xl mt-4">APK → GitHub Publisher</h1>
        <p className="text-white/50 text-sm mt-1">APK nakho → GitHub Release ma publish thashe → direct download link malshe → ej link sathe app Community App Store ma pending review ma jashe. Download GitHub thi thashe, etle server par load nahi aave. ₹0 free.</p>
      </div>

      {configured === false && (
        <div className="glass rounded-[24px] p-4 mt-5 border !border-[#FFC24D]/40 rise">
          <p className="font-black text-[#FFC24D] flex items-center gap-2"><AlertTriangle className="w-5 h-5 shrink-0" /> GitHub setup pending chhe</p>
          <p className="text-white/55 text-sm mt-1">Admin e ek var Vercel ma <b className="text-white">GITHUB_TOKEN</b> (fine-grained, fakt {repo} repo, Contents read/write) nakhvu padshe. Token chat ma kadi moklvu nahi.</p>
        </div>
      )}

      {!user && role !== 'loading' && (
        <div className="glass rounded-[24px] p-5 mt-5 text-center rise">
          <p className="font-black">Pehla login karo</p>
          <p className="text-white/50 text-sm mt-1">Store ma login karya pachhi ahi aavo — session ej chalshe.</p>
          <a href="/" className="inline-block mt-4 bg-[#2EE59D] text-black font-black px-7 py-3.5 rounded-full">Store ma Login</a>
        </div>
      )}
      {user && role === 'none' && (
        <div className="glass rounded-[24px] p-4 mt-5 rise">
          <p className="font-black flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-[#2EE59D] shrink-0" /> Verified Developer j GitHub publish kari shake</p>
          <p className="text-white/55 text-sm mt-1">Safety mate badha signup seedha Amit na GitHub repo ma upload nathi kari sakta. Admin pase verify karavo, ke normal rite <a href="/" className="text-[#2EE59D] font-bold">store ma app submit</a> karo — review pachhi live thashe.</p>
        </div>
      )}

      {(role === 'super' || role === 'verified') && (
        <div className="space-y-3 mt-5 rise">
          <p className="text-xs font-black text-[#2EE59D]">{role === 'super' ? 'SUPER ADMIN' : 'VERIFIED DEVELOPER'} · {repo}</p>
          <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="App nu naam *" className={input} />
          <input value={f.developer} onChange={e => setF({ ...f, developer: e.target.value })} placeholder="Developer naam" className={input} />
          <input value={f.tagline} onChange={e => setF({ ...f, tagline: e.target.value })} placeholder="Ek line ma tagline *" className={input} />
          <textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Full description" rows={3} className={input} />
          <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
            {CATEGORIES.slice(1).map(c => (
              <button key={c} onClick={() => setF({ ...f, category: c })} className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap ${f.category === c ? 'bg-[#2EE59D] text-black' : 'glass text-white/60'}`}>{c}</button>
            ))}
          </div>
          <label className="glass rounded-[24px] p-5 flex flex-col items-center gap-2 cursor-pointer text-center">
            <Upload className="w-8 h-8 text-[#2EE59D]" />
            <span className="font-black">{file ? file.name : 'APK pasand karo'}</span>
            <span className="text-white/45 text-xs">Signed release APK · 50 MB sudhi · package/version auto-check thashe</span>
            <input type="file" accept=".apk,application/vnd.android.package-archive" className="hidden" onChange={e => pick(e.target.files?.[0] || null)} />
          </label>

          {info && (
            <div className="glass rounded-[24px] p-4 text-sm space-y-1">
              <p className="font-black text-[#2EE59D] flex items-center gap-2"><Check className="w-4 h-4" /> APK check pass</p>
              <p className="text-white/60">Package: <b className="text-white">{info.packageName}</b> · v{info.versionName} ({info.versionCode}) · {(info.sizeBytes / 1048576).toFixed(1)} MB</p>
              <p className="text-white/45 text-xs break-all">SHA-256: {info.sha256}</p>
              {info.highRisk.length > 0 && <p className="text-[#FFC24D] font-bold">High-risk: {info.highRisk.map(highRiskLabel).join(', ')}</p>}
              <p className="text-white/40 text-xs">Auto malware scan thatu nathi (scan_unavailable) — admin manual review pachhi j store ma live thashe.</p>
            </div>
          )}
          {info && info.highRisk.length > 0 && (
            <textarea value={riskWhy} onChange={e => setRiskWhy(e.target.value)} rows={2} placeholder="High-risk permission kem joie chhe? *" className={input} />
          )}
          <input value={f.changelog} onChange={e => setF({ ...f, changelog: e.target.value })} placeholder="What's new (changelog)" className={input} />
          <label className="flex gap-3 items-start glass rounded-2xl p-4 cursor-pointer">
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-1 w-5 h-5 accent-[#2EE59D] shrink-0" />
            <span className="text-sm text-white/65">Hu <a href="/developer-agreement" className="text-[#2EE59D] font-bold">Developer Agreement</a> manjoor karu chhu. Aa mari potani app chhe, malware/copy nathi.</span>
          </label>

          {step > 0 && step < 4 && (
            <div className="glass rounded-[24px] p-4 space-y-2">
              {steps.map((s, i) => (
                <p key={s} className={`flex items-center gap-2 text-sm font-bold ${step > i ? 'text-[#2EE59D]' : 'text-white/35'}`}>
                  {step === i + 1 ? <Loader2 className="w-4 h-4 animate-spin" /> : step > i + 1 ? <Check className="w-4 h-4" /> : <span className="w-4 h-4 rounded-full border border-white/25 inline-block" />} {s}
                </p>
              ))}
            </div>
          )}
          {err && <div className="rounded-[24px] p-4 bg-[#FF5D73]/15 border border-[#FF5D73]/40 text-[#FF8FA0] font-bold text-sm">{err}</div>}

          {result ? (
            <div className="glass rounded-[24px] p-5 space-y-3 pop">
              <p className="font-black text-[#2EE59D] text-lg">Thai gayu! 🎉</p>
              <p className="text-white/60 text-sm">GitHub Release bani gayi ane app store ma <b className="text-white">pending review</b> ma chhe. Admin approve kare etle badha ne dekhase.</p>
              <p className="text-xs text-white/45">Direct download link:</p>
              <p className="text-sm font-bold break-all">{result.downloadUrl}</p>
              <div className="flex gap-2">
                <button onClick={() => { navigator.clipboard?.writeText(result.downloadUrl); setCopied(true); }} className="flex-1 bg-[#2EE59D] text-black font-black py-3.5 rounded-full flex items-center justify-center gap-2"><Copy className="w-4 h-4" /> {copied ? 'Copy thayu' : 'Link Copy'}</button>
                <a href={result.releaseUrl} target="_blank" rel="noreferrer" className="flex-1 glass font-black py-3.5 rounded-full flex items-center justify-center gap-2">GitHub <ExternalLink className="w-4 h-4" /></a>
              </div>
              {role === 'super' && <a href="/owner-control-secure" className="block text-center text-[#2EE59D] font-black text-sm">Super Admin ma approve karo →</a>}
            </div>
          ) : (
            <button onClick={publish} disabled={step > 0 && step < 4} className="w-full bg-[#2EE59D] text-black font-black py-4 rounded-full text-base disabled:opacity-50 glow">
              {step > 0 && step < 4 ? 'Publish thay chhe…' : 'GitHub ma Publish + Store ma Nakho 🚀'}
            </button>
          )}
        </div>
      )}
      <p className="text-white/35 text-xs mt-6 text-center">Token fakt server par rahe chhe, browser ma kadi aavtu nathi. Fakt Verified Developer / Super Admin.</p>
    </main>
  );
}
