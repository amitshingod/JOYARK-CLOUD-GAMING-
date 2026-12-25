'use client';
// Super Admin dashboard — /owner-control-secure
// Security model: NO data is fetched until the signed-in user is verified
// admin (profiles.is_admin or user_roles super_admin). Everyone else sees
// a plain 404 screen. Real protection is Supabase RLS + guard triggers —
// a hidden URL is not security, it is only obscurity on top.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldCheck, LayoutDashboard, Check, X, Ban, Star, Trash2, Users, ScrollText,
  Settings, Bell, Bug, ChevronLeft, BadgeCheck, RotateCcw, PauseCircle, KeyRound } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { highRiskLabel } from '../../lib/apk';

const sb = supabase();
type Tab = 'overview'|'approval'|'apps'|'users'|'alerts'|'bugs'|'audit'|'settings';
const fmtDate = (s?: string) => s ? new Date(s).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'numeric', minute:'2-digit' }) : '—';
const fmtMB = (n?: number) => !n ? '0 MB' : (n / 1048576).toFixed(n > 104857600 ? 0 : 1) + ' MB';

export default function OwnerControl() {
  const [gate, setGate] = useState<'checking'|'denied'|'admin'>('checking');
  const [me, setMe] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [toast, setToast] = useState<string|null>(null);
  const [sqlPending, setSqlPending] = useState(false);
  const [loadError, setLoadError] = useState<string|null>(null);
  const [errorToast, setErrorToast] = useState<string|null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [apps, setApps] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [bugs, setBugs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [query, setQuery] = useState('');
  const [appFilter, setAppFilter] = useState('all');

  const notify = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3600); };
  const notifyError = (m: string) => { setErrorToast(m); }; // errors stay until dismissed — never silent

  const load = useCallback(async () => {
    if (!sb) return;
    const [ov, a, p, r, au, al, b, st] = await Promise.all([
      sb.rpc('admin_overview'),
      sb.from('apps').select('*').order('created_at', { ascending: false }),
      sb.from('profiles').select('*').order('created_at', { ascending: false }),
      sb.from('user_roles').select('*'),
      sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
      sb.from('security_alerts').select('*').order('created_at', { ascending: false }).limit(100),
      sb.from('bug_reports').select('*').order('created_at', { ascending: false }).limit(100),
      sb.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
    ]);
    // Banner ONLY when a table/function is genuinely missing (Phase 3/4 SQL
    // not run). Any other error (RLS, network) shows its exact message —
    // Phase 3+4 SQL has run live, so a stale "pending" banner is wrong.
    const errs = [ov.error, al.error, st.error].filter(Boolean);
    const missing = errs.some((e: any) =>
      ['42P01','42883','PGRST202','PGRST205'].includes(e.code) ||
      /does not exist|schema cache|could not find/i.test(e.message || ''));
    setSqlPending(missing);
    setLoadError(!missing && errs.length ? errs.map((e: any) => e.message).join(' · ') : null);
    if (ov.data) setOverview(ov.data);
    if (a.data) setApps(a.data);
    if (p.data) setProfiles(p.data);
    if (r.data) setRoles(r.data);
    if (au.data) setAudit(au.data);
    if (al.data) setAlerts(al.data);
    if (b.data) setBugs(b.data);
    if (st.data) setSettings(st.data);
  }, []);

  useEffect(() => {
    (async () => {
      if (!sb) { setGate('denied'); return; }
      const { data: { session } } = await sb.auth.getSession();
      const u = session?.user;
      if (!u) { setGate('denied'); return; }
      const [{ data: prof }, { data: role }] = await Promise.all([
        sb.from('profiles').select('*').eq('id', u.id).maybeSingle(),
        sb.from('user_roles').select('role').eq('user_id', u.id).eq('role', 'super_admin').maybeSingle(),
      ]);
      if (!prof?.is_admin && !role) { setGate('denied'); return; }
      setMe({ id: u.id, email: u.email, name: prof?.display_name || u.email });
      setGate('admin');
      load();
    })();
  }, [load]);

  const act = async (label: string, fn: () => PromiseLike<{ error: any; data?: any }>) => {
    const { error, data } = await fn();
    if (error) { notifyError(label + ' fail: ' + error.message + (error.code ? ' (' + error.code + ')' : '')); return false; }
    // RLS can silently update 0 rows with no error — treat as failure.
    if (Array.isArray(data) && data.length === 0) {
      notifyError(label + ' fail: koi row update nahi thayo — admin permission / RLS check karo'); return false;
    }
    notify(label + ' ✓'); load(); return true;
  };
  const setStatus = (app: any, status: string, extra: any = {}) =>
    act(app.name + ' → ' + status, () => sb!.from('apps').update({ status, ...extra }).eq('id', app.id).select('id'));

  const approve = async (app: any) => {
    let note = app.scan_note || '';
    if (app.scan_status === 'suspicious' && !note) {
      note = window.prompt('Suspicious app chhe — approve karva nu karan lakho (farjiyat):') || '';
      if (!note.trim()) { notify('Karan vagar suspicious approve nahi thay'); return; }
    }
    if (app.scan_status === 'malicious') { notifyError('Malicious app approve nahi thay ⛔'); return; }
    // Package clash: unique index allows ONE approved app per package_name.
    // Approving a new version of same package (e.g. 8D CONVERTER vs approved
    // 8D Audio Engine, both com.amit.audio8d) used to fail on that index.
    // Replace: suspend old approved first, then approve new; restore on fail.
    const pkg = (app.package_name || '').trim().toLowerCase();
    const clash = pkg ? apps.find(a => a.id !== app.id && a.status === 'approved' &&
      (a.package_name || '').trim().toLowerCase() === pkg) : null;
    const msg = clash
      ? app.name + ' approve karvu? Junu approved "' + clash.name + '" (ej package ' + app.package_name + ') suspend thai ne aa eni jagya leshe.'
      : app.name + ' approve karvu? Live thai jashe.';
    if (!window.confirm(msg)) return;
    if (clash) {
      const { error: e1, data: d1 } = await sb!.from('apps')
        .update({ status: 'suspended', featured: false }).eq('id', clash.id).select('id');
      if (e1 || !d1?.length) {
        notifyError('Junu app suspend fail: ' + (e1 ? e1.message + (e1.code ? ' (' + e1.code + ')' : '') : 'koi row update nahi thayo'));
        return;
      }
      const ok = await setStatus(app, 'approved', { scan_note: note, rejection_reason: '' });
      if (!ok) { // put old version back live
        const { error: e2 } = await sb!.from('apps').update({ status: 'approved' }).eq('id', clash.id).select('id');
        if (e2) notifyError('Navu approve fail thayu ane junu restore pan fail: ' + e2.message + ' — Apps tab mathi "' + clash.name + '" Restore karo');
        load();
      } else notify(app.name + ' live ✓ junu "' + clash.name + '" suspend thayu');
      return;
    }
    setStatus(app, 'approved', { scan_note: note, rejection_reason: '' });
  };
  const reject = async (app: any) => {
    const reason = window.prompt(app.name + ' reject karva nu karan (developer ne dekhase):') || '';
    if (!window.confirm(app.name + ' reject karvu?')) return;
    setStatus(app, 'rejected', { rejection_reason: reason, featured: false });
  };
  const suspend = (app: any) => {
    if (!window.confirm(app.name + ' suspend karvu? Download tarat bandh thai jashe.')) return;
    setStatus(app, 'suspended', { featured: false });
  };

  const counts = useMemo(() => overview || {
    users: profiles.length,
    developers: new Set(apps.map(a => a.owner_id).filter(Boolean)).size,
    approved: apps.filter(a => a.status === 'approved').length,
    pending: apps.filter(a => a.status === 'pending').length,
    rejected: apps.filter(a => a.status === 'rejected').length,
    suspended: apps.filter(a => a.status === 'suspended').length,
    suspicious: apps.filter(a => a.scan_status === 'suspicious').length,
    malicious: apps.filter(a => a.scan_status === 'malicious').length,
    downloads: apps.reduce((s, a) => s + (a.downloads_count || 0), 0),
    bugs_open: bugs.filter(b => b.status === 'Open').length,
    alerts_unreviewed: alerts.filter(a => !a.reviewed).length,
    apk_bytes: apps.reduce((s, a) => s + (a.apk_size_bytes || 0), 0),
  }, [overview, apps, profiles, bugs, alerts]);

  if (gate === 'checking') return <Shell><div className="pt-32 text-center rise">
    <div className="skeleton w-20 h-20 rounded-[24px] mx-auto" /><p className="font-black mt-4">Loading…</p></div></Shell>;
  if (gate === 'denied') return <Shell><div className="pt-32 text-center rise">
    <p className="font-black text-7xl text-white/15">404</p>
    <p className="font-black text-xl mt-3">Page not found</p>
    <p className="text-white/45 text-sm mt-2">Aa page astitva ma nathi.</p>
    <a href="/" className="inline-block mt-6 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">Store par jav</a>
  </div></Shell>;

  const pending = apps.filter(a => a.status === 'pending');
  const shownApps = apps.filter(a =>
    (appFilter === 'all' || a.status === appFilter) &&
    (a.name + a.developer + (a.package_name || '')).toLowerCase().includes(query.toLowerCase()));
  const tabs: [Tab, string, any, number?][] = [
    ['overview', 'Overview', LayoutDashboard],
    ['approval', 'Approval', Check, pending.length || undefined],
    ['apps', 'Apps', Star],
    ['users', 'Users', Users],
    ['alerts', 'Alerts', Bell, counts.alerts_unreviewed || undefined],
    ['bugs', 'Bugs', Bug, counts.bugs_open || undefined],
    ['audit', 'Audit', ScrollText],
    ['settings', 'Settings', Settings],
  ];

  return <Shell>
    {toast && <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] glass-strong rounded-full px-5 py-3 font-bold text-sm toast-in max-w-[94vw] text-center">{toast}</div>}
    {errorToast && <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] w-[94vw] max-w-md rounded-3xl p-4 font-bold text-sm toast-in bg-[#3a0d16] border border-[#FF5D73]/60 text-[#FFD7DD] shadow-2xl">
      <p className="break-words">⚠️ {errorToast}</p>
      <button onClick={() => setErrorToast(null)} className="mt-3 bg-[#FF5D73] text-white font-black px-5 py-2 rounded-full spring-fast active:scale-95">Bandh karo</button>
    </div>}
    <header className="pt-5">
      <a href="/" className="glass w-10 h-10 rounded-full grid place-items-center spring-fast active:scale-90"><ChevronLeft /></a>
      <h1 className="font-black text-2xl mt-4 flex items-center gap-2"><ShieldCheck className="text-[#2EE59D]" /> Super Admin</h1>
      <p className="text-white/45 text-sm mt-1">{me?.name} · {me?.email}</p>
      {sqlPending && <p className="mt-3 glass rounded-2xl p-4 text-sm text-[#FBBF24] font-bold">
        Admin SQL haji live Supabase par run nathi thayu — settings/alerts/overview pending chhe.
        Apps, users ane audit juni rite chale chhe.</p>}
      {loadError && <p className="mt-3 glass rounded-2xl p-4 text-sm text-[#FF8FA0] font-bold break-words">
        Admin data load error: {loadError}</p>}
    </header>

    <div className="flex gap-2 mt-5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
      {tabs.map(([t, label, Icon, badge]) => <button key={t} onClick={() => setTab(t)}
        className={`relative shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-full font-black text-[13px] spring-fast active:scale-90 ${tab === t ? 'bg-[#2EE59D] text-black' : 'glass text-white/60'}`}>
        <Icon className="w-4 h-4" />{label}
        {badge ? <span className="bg-[#FF5D73] text-white text-[10px] px-1.5 py-0.5 rounded-full">{badge}</span> : null}
      </button>)}
    </div>

    {tab === 'overview' && <div className="rise mt-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[[counts.users, 'Users'], [counts.developers, 'Developers'], [counts.downloads, 'Downloads'],
          [counts.approved, 'Published'], [counts.pending, 'Pending'], [counts.suspended, 'Suspended'],
          [counts.rejected, 'Rejected'], [counts.suspicious, 'Suspicious'], [counts.malicious, 'Malicious'],
          [counts.bugs_open, 'Open Bugs'], [counts.alerts_unreviewed, 'Alerts'], [fmtMB(counts.apk_bytes), 'APK Size']]
          .map(([v, l]) => <div key={l as string} className="glass rounded-2xl py-3 px-1 min-w-0">
            <p className={`font-black truncate ${l === 'Malicious' && Number(v) > 0 ? 'text-[#FF5D73]' : ''}`}>{v}</p>
            <p className="text-white/40 text-[10px] font-bold truncate">{l}</p></div>)}
      </div>
      <p className="text-white/40 text-xs mt-3">Storage note: Supabase free 1 GB file storage, 5 GB egress/month. APK total upar chhe — 80% najik aave to junna files saf karva padshe.</p>
      <h3 className="font-black mt-6 mb-2">Recent uploads</h3>
      <div className="space-y-2">{apps.slice(0, 5).map(a => <Row key={a.id} title={a.name}
        sub={`${a.developer} · ${a.status} · ${fmtDate(a.created_at)}`} />)}
        {apps.length === 0 && <Empty text="Haji app nathi" />}</div>
      <h3 className="font-black mt-6 mb-2">Recent sign-ups</h3>
      <div className="space-y-2">{profiles.slice(0, 5).map(p => <Row key={p.id}
        title={p.display_name || 'User'} sub={`${p.is_admin ? 'Super Admin · ' : ''}${fmtDate(p.created_at)}`} />)}
        {profiles.length === 0 && <Empty text="Haji user nathi" />}</div>
    </div>}

    {tab === 'approval' && <div className="rise mt-4 space-y-3">
      {pending.map(a => <AppCard key={a.id} app={a}>
        <div className="flex gap-3 mt-4">
          <Btn danger onClick={() => reject(a)}><X className="w-4 h-4" />Reject</Btn>
          <Btn primary onClick={() => approve(a)}><Check className="w-4 h-4" />Approve</Btn>
        </div></AppCard>)}
      {pending.length === 0 && <Empty text="Queue khali chhe ✅ Badhi apps check thai gayi" />}
    </div>}

    {tab === 'apps' && <div className="rise mt-4">
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="App / developer / package shodho…"
        className="w-full glass rounded-full px-5 py-3.5 font-semibold placeholder:text-white/35" />
      <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar pb-1">
        {['all', 'approved', 'pending', 'suspended', 'rejected'].map(f =>
          <button key={f} onClick={() => setAppFilter(f)}
            className={`shrink-0 px-4 py-2 rounded-full font-black text-xs capitalize spring-fast active:scale-90 ${appFilter === f ? 'bg-[#2EE59D] text-black' : 'glass text-white/60'}`}>{f}</button>)}
      </div>
      <div className="space-y-3 mt-3">{shownApps.map(a => <AppCard key={a.id} app={a}>
        <div className="flex gap-2 mt-4 flex-wrap">
          {a.status === 'approved' && <>
            <Btn onClick={() => act(a.name + (a.featured ? ' unfeature' : ' feature'),
              () => sb!.from('apps').update({ featured: !a.featured }).eq('id', a.id))}>
              <Star className="w-4 h-4" fill={a.featured ? 'currentColor' : 'none'} />{a.featured ? 'Featured' : 'Feature'}</Btn>
            <Btn danger onClick={() => suspend(a)}><PauseCircle className="w-4 h-4" />Suspend</Btn></>}
          {a.status === 'suspended' && <Btn primary onClick={() => approve(a)}>
            <RotateCcw className="w-4 h-4" />Restore</Btn>}
          {a.status === 'pending' && <>
            <Btn danger onClick={() => reject(a)}><X className="w-4 h-4" />Reject</Btn>
            <Btn primary onClick={() => approve(a)}><Check className="w-4 h-4" />Approve</Btn></>}
          {a.status === 'rejected' && <Btn onClick={() => setStatus(a, 'pending')}><RotateCcw className="w-4 h-4" />Re-review</Btn>}
          <Btn danger onClick={() => {
            if (window.confirm(a.name + ' kayam mate delete karvu? Aa pachhu nahi aave.'))
              act(a.name + ' delete', () => sb!.from('apps').delete().eq('id', a.id));
          }}><Trash2 className="w-4 h-4" />Delete</Btn>
        </div></AppCard>)}
        {shownApps.length === 0 && <Empty text="Kai malyu nahi" />}</div>
    </div>}

    {tab === 'users' && <div className="rise mt-4 space-y-3">
      {profiles.map(p => {
        const userApps = apps.filter(a => a.owner_id === p.id);
        const role = roles.filter(r => r.user_id === p.id).map(r => r.role).join(', ');
        return <div key={p.id} className="glass rounded-[26px] p-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 shrink-0 rounded-full bg-[#2EE59D]/15 grid place-items-center font-black text-[#2EE59D]">{(p.display_name || 'U')[0]}</span>
            <div className="flex-1 min-w-0">
              <p className="font-black truncate flex items-center gap-1.5">{p.display_name || 'User'}
                {p.verified_developer && <BadgeCheck className="w-4 h-4 text-[#2EE59D] shrink-0" />}
                {p.is_admin && <span className="text-[10px] bg-[#2EE59D] text-black px-2 py-0.5 rounded-full shrink-0">SUPER ADMIN</span>}
                {p.is_banned && <span className="text-[10px] bg-[#FF5D73] text-white px-2 py-0.5 rounded-full shrink-0">BANNED</span>}</p>
              <p className="text-white/45 text-xs truncate">{role || 'user'} · {userApps.length} apps · {userApps.filter(a => a.status === 'approved').length} published · {fmtDate(p.created_at)}</p>
              {p.is_banned && p.ban_reason && <p className="text-[#FF8FA0] text-xs mt-1">Ban karan: {p.ban_reason}</p>}
            </div>
          </div>
          {p.id !== me?.id && <div className="flex gap-2 mt-3 flex-wrap">
            <Btn onClick={() => act((p.display_name || 'User') + (p.verified_developer ? ' unverified' : ' verified'),
              () => sb!.from('profiles').update({ verified_developer: !p.verified_developer }).eq('id', p.id))}>
              <BadgeCheck className="w-4 h-4" />{p.verified_developer ? 'Verified ✓' : 'Verify karo'}</Btn>
            {p.is_banned
              ? <Btn primary onClick={() => { if (window.confirm('Ban hatavvu?')) act('Unban', () => sb!.from('profiles').update({ is_banned: false, ban_reason: '' }).eq('id', p.id)); }}>
                  <RotateCcw className="w-4 h-4" />Unban</Btn>
              : <Btn danger onClick={() => {
                  const reason = window.prompt('Ban karva nu karan:') || '';
                  if (window.confirm((p.display_name || 'User') + ' ne ban karvu? Ena badha apps chhupai jashe.'))
                    act('Ban', () => sb!.from('profiles').update({ is_banned: true, ban_reason: reason }).eq('id', p.id));
                }}><Ban className="w-4 h-4" />Ban</Btn>}
          </div>}
        </div>;
      })}
      {profiles.length === 0 && <Empty text="Haji user nathi" />}
    </div>}

    {tab === 'alerts' && <div className="rise mt-4 space-y-2">
      {alerts.map(al => <div key={al.id} className={`glass rounded-2xl p-4 ${al.reviewed ? 'opacity-50' : ''}`}>
        <p className="font-black text-sm flex items-center gap-2">
          <span className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${al.severity === 'critical' || al.severity === 'high' ? 'bg-[#FF5D73] text-white' : 'bg-[#FBBF24] text-black'}`}>{al.severity}</span>
          <span className="min-w-0 break-words">{al.title}</span></p>
        {al.detail && <p className="text-white/50 text-xs mt-1 break-words">{al.detail}</p>}
        <p className="text-white/35 text-xs mt-1">{fmtDate(al.created_at)}</p>
        {!al.reviewed && <button onClick={() => act('Alert reviewed', () => sb!.from('security_alerts').update({ reviewed: true }).eq('id', al.id))}
          className="mt-2 text-[#2EE59D] text-xs font-black">Reviewed ✓ mark karo</button>}
      </div>)}
      {alerts.length === 0 && <Empty text={sqlPending ? 'Admin SQL pachhi alerts aavshe' : 'Kai alert nathi ✅'} />}
    </div>}

    {tab === 'bugs' && <div className="rise mt-4 space-y-2">
      {bugs.map(b => <div key={b.id} className="glass rounded-2xl p-4">
        <p className="font-black text-sm break-words">{b.title}
          <span className="ml-2 text-[10px] glass px-2 py-0.5 rounded-full">{b.severity} · {b.status}</span></p>
        <p className="text-white/50 text-xs mt-1 break-words">{b.detail}</p>
        <p className="text-white/35 text-xs mt-1">{apps.find(a => a.id === b.app_id)?.name || 'App'} · {fmtDate(b.created_at)}</p>
        {b.status === 'Open' && <div className="flex gap-2 mt-2">
          {['Fixed', 'Closed'].map(s => <button key={s}
            onClick={() => act('Bug ' + s, () => sb!.from('bug_reports').update({ status: s }).eq('id', b.id))}
            className="text-[#2EE59D] text-xs font-black glass px-3 py-1.5 rounded-full">{s}</button>)}
        </div>}
      </div>)}
      {bugs.length === 0 && <Empty text="Kai bug report nathi ✅" />}
    </div>}

    {tab === 'audit' && <div className="rise mt-4 space-y-2">
      {audit.map(l => <div key={l.id} className="glass rounded-2xl p-4">
        <p className="font-black text-sm break-words">{l.action} <span className="text-white/40 font-semibold">· {l.target_table}</span></p>
        <p className="text-white/50 text-xs mt-1 break-words">
          {l.old_status ? l.old_status + ' → ' : ''}{l.new_status || ''} · {fmtDate(l.created_at)}</p>
      </div>)}
      {audit.length === 0 && <Empty text="Haji audit log nathi" />}
      <p className="text-white/35 text-xs">Audit logs app/API thi badli ke delete kari shakta nathi — fakt database trigger lakhe chhe.</p>
    </div>}

    {tab === 'settings' && <SettingsTab settings={settings} sqlPending={sqlPending} notify={notify} reload={load} />}
  </Shell>;
}

function SettingsTab({ settings, sqlPending, notify, reload }: any) {
  const [cats, setCats] = useState('');
  const [mfa, setMfa] = useState<any>(null);
  const [enrol, setEnrol] = useState<any>(null);
  const [code, setCode] = useState('');
  useEffect(() => { if (settings) setCats((settings.categories || []).join(', ')); }, [settings]);
  const loadMfa = useCallback(async () => {
    if (!sb) return;
    const { data } = await sb.auth.mfa.listFactors();
    setMfa(data?.totp?.filter((f: any) => f.status === 'verified') || []);
  }, []);
  useEffect(() => { loadMfa(); }, [loadMfa]);

  const save = async (patch: any, label: string) => {
    const { error } = await sb!.from('platform_settings')
      .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) { notify(label + ' fail: ' + error.message); return; }
    notify(label + ' ✓'); reload();
  };
  const toggle = (key: string, label: string) => {
    if (!settings) return;
    if (key === 'maintenance_mode' && !settings.maintenance_mode &&
        !window.confirm('Maintenance ON karvu? Admin sivaay badha ne store bandh dekhase.')) return;
    save({ [key]: !settings[key] }, label);
  };

  return <div className="rise mt-4 space-y-3">
    {sqlPending || !settings
      ? <Empty text="Admin SQL run thaya pachhi settings chalu thashe" />
      : <>
        {([['uploads_enabled', 'Uploads chalu', 'Bandh karo to navi app submit nahi thay'],
           ['maintenance_mode', 'Maintenance mode', 'Admin sivaay badha ne store bandh dekhase'],
           ['require_google_registration', 'Google registration farjiyat', 'Hamna fakt chetvani — API haji connect nathi']] as const)
          .map(([key, label, sub]) => <div key={key} className="glass rounded-[26px] p-4 flex items-center gap-3">
            <div className="flex-1 min-w-0"><p className="font-black">{label}</p>
              <p className="text-white/45 text-xs">{sub}</p></div>
            <button aria-label={label} onClick={() => toggle(key, label)}
              className={`shrink-0 w-14 h-8 rounded-full p-1 spring-fast ${settings[key] ? 'bg-[#2EE59D]' : 'bg-white/15'}`}>
              <span className={`block w-6 h-6 rounded-full bg-white spring-fast ${settings[key] ? 'translate-x-6' : ''}`} />
            </button></div>)}
        <div className="glass rounded-[26px] p-4">
          <p className="font-black">Categories</p>
          <p className="text-white/45 text-xs mt-0.5">Comma thi alag lakho</p>
          <input value={cats} onChange={e => setCats(e.target.value)}
            className="w-full mt-3 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 font-semibold" />
          <button onClick={() => save({ categories: cats.split(',').map((s: string) => s.trim()).filter(Boolean) }, 'Categories')}
            className="mt-3 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">Save karo</button>
        </div>
      </>}

    <div className="glass rounded-[26px] p-4">
      <p className="font-black flex items-center gap-2"><KeyRound className="w-5 h-5 text-[#2EE59D]" /> 2FA (TOTP)</p>
      {mfa === null ? <p className="text-white/45 text-sm mt-1">Check karu chhu…</p>
        : mfa.length > 0 ? <p className="text-[#2EE59D] text-sm font-bold mt-1">2FA chalu chhe ✓ ({mfa.length} authenticator)</p>
        : enrol ? <div className="mt-3">
            <p className="text-white/60 text-sm">Authenticator app (Google Authenticator) thi QR scan karo, pachhi 6-ank no code nakho:</p>
            {enrol.totp?.qr_code && <img src={enrol.totp.qr_code} alt="2FA QR" className="w-44 h-44 mt-3 rounded-2xl bg-white p-2" />}
            <p className="text-white/40 text-xs mt-2 break-all">Secret: {enrol.totp?.secret}</p>
            <div className="flex gap-2 mt-3">
              <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric" placeholder="123456"
                className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-full px-5 py-3 font-black tracking-[.3em]" />
              <button onClick={async () => {
                  const { data: ch, error: e1 } = await sb!.auth.mfa.challenge({ factorId: enrol.id });
                  if (e1 || !ch) { notify('Challenge fail: ' + (e1?.message || '')); return; }
                  const { error: e2 } = await sb!.auth.mfa.verify({ factorId: enrol.id, challengeId: ch.id, code });
                  if (e2) { notify('Code khoto chhe: ' + e2.message); return; }
                  notify('2FA chalu thai gayu 🎉'); setEnrol(null); loadMfa();
                }} className="shrink-0 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">Verify</button>
            </div></div>
        : <div className="mt-2">
            <p className="text-white/55 text-sm">2FA haji chalu nathi. Enrol karo to admin login ma authenticator code pan joie.</p>
            <p className="text-[#FBBF24] text-xs font-bold mt-1">Dhyan: phone khovai jaay to Supabase dashboard thi factor kadhvo padshe. Enforcement (aal2) haji bandh chhe — enrol thaya pachhi chalu karisu.</p>
            <button onClick={async () => {
                const { data, error } = await sb!.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AMITKODE Admin' });
                if (error) { notify('Enrol fail: ' + error.message); return; }
                setEnrol(data);
              }} className="mt-3 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">2FA enrol karo</button>
          </div>}
    </div>
  </div>;
}

function Shell({ children }: any) {
  return <div className="min-h-screen max-w-3xl mx-auto px-4 pb-24 relative overflow-x-clip">
    <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 rounded-full opacity-25"
      style={{ background: 'radial-gradient(circle,#2EE59D55,transparent 65%)' }} />
    {children}
  </div>;
}
function Row({ title, sub }: any) {
  return <div className="glass rounded-2xl p-4"><p className="font-black text-sm truncate">{title}</p>
    <p className="text-white/45 text-xs truncate">{sub}</p></div>;
}
function Empty({ text }: any) {
  return <div className="text-center py-12"><p className="font-black text-white/60">{text}</p></div>;
}
function Btn({ children, onClick, primary, danger }: any) {
  return <button onClick={onClick}
    className={`flex-1 min-w-[110px] py-3 px-3 rounded-full font-black text-sm spring-fast active:scale-95 flex items-center justify-center gap-2 ${primary ? 'bg-[#2EE59D] text-black' : danger ? 'glass text-[#FF8FA0]' : 'glass'}`}>{children}</button>;
}
function AppCard({ app, children }: any) {
  const a = app;
  return <div className="glass rounded-[26px] p-4 rise">
    <div className="flex gap-3">
      {a.icon_url
        ? <img src={a.icon_url} alt={a.name} className="w-[52px] h-[52px] rounded-[16px] object-cover shrink-0" />
        : <span className="w-[52px] h-[52px] rounded-[16px] grid place-items-center text-2xl shrink-0"
            style={{ background: (a.color || '#2EE59D') + '26', border: '1px solid ' + (a.color || '#2EE59D') + '55' }}>{a.icon || '📱'}</span>}
      <div className="flex-1 min-w-0">
        <p className="font-black break-words">{a.name}
          {a.featured && <span className="ml-2 text-[10px] bg-[#FFC24D] text-black px-2 py-0.5 rounded-full align-middle">FEATURED</span>}</p>
        <p className="text-white/45 text-xs break-words">{a.developer} · {a.category} · v{a.version} · {a.size || '—'} · ⬇ {a.downloads_count || 0}</p>
        <p className="mt-1.5 flex gap-1.5 flex-wrap">
          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${a.status === 'approved' ? 'bg-[#2EE59D]/20 text-[#2EE59D]' : a.status === 'pending' ? 'bg-[#FBBF24]/20 text-[#FBBF24]' : 'bg-[#FF5D73]/20 text-[#FF8FA0]'}`}>{a.status}</span>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full glass text-[#FBBF24]">scan: {a.scan_status || 'scan_unavailable'}</span>
        </p>
        <p className="text-white/50 text-xs mt-2 break-words">
          {a.package_name || 'package —'} · code {a.version_code || '—'} · Android API {a.min_sdk || '—'}–{a.target_sdk || '—'}
          {a.apk_size_bytes ? ' · ' + fmtMB(a.apk_size_bytes) : ''} · {fmtDate(a.created_at)}</p>
        {a.apk_sha256 && <p className="text-white/35 text-[11px] mt-1 break-all">SHA-256 {a.apk_sha256}</p>}
        {a.cert_sha256 && <p className="text-white/35 text-[11px] break-all">Cert {a.cert_sha256}</p>}
        {a.high_risk?.length > 0 && <p className="text-[#FF8FA0] text-xs font-bold mt-1.5">
          High-risk: {a.high_risk.map(highRiskLabel).join(', ')}</p>}
        {a.risk_explanation && <p className="text-white/60 text-xs mt-1 break-words">Developer karan: {a.risk_explanation}</p>}
        {a.permissions?.length > 0 && <p className="text-white/40 text-xs mt-1 break-words">
          {a.permissions.map(highRiskLabel).join(' · ')}</p>}
        {a.rejection_reason && <p className="text-[#FF8FA0] text-xs mt-1 break-words">Reject karan: {a.rejection_reason}</p>}
        <p className="text-white/35 text-[11px] mt-1.5">Auto malware-scan nathi — manual review j chhe. “100% safe” kadi nahi.</p>
      </div>
    </div>
    {children}
  </div>;
}
