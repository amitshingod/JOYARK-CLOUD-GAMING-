'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Home, Compass, Upload, User, ShieldCheck, Star, Download, Bookmark, Bug, X, Check, ChevronLeft, ChevronRight, Send, Sparkles, Youtube, Instagram, MessageCircle, ScanFace, Bell, Trash2, BadgeCheck, Zap, LayoutGrid, Menu, Settings, HelpCircle, Share2, TrendingUp, Clock, Trophy, Plus, Info, Globe, LogOut, Mail, Gamepad2, Music, Wrench, Brain, BookOpen, Users, Wallet, HeartPulse, Flag, UserPlus, UserCheck, ThumbsUp } from 'lucide-react';
import { CATEGORIES, AppItem, Review, BugReport, fmtCount } from '../lib/data';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { inspectApk, highRiskLabel, ApkReport } from '../lib/apk';

type View = 'home'|'apps'|'search'|'categories'|'menu'|'upload'|'profile'|'admin'|'detail'|'login'|'saved';
const sb = supabase();
const isUuid = (s:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s);
const CAT_ICONS:Record<string,any> = { All:LayoutGrid, Music, Games:Gamepad2, Tools:Wrench, AI:Brain, Education:BookOpen, Social:Users, Finance:Wallet, Health:HeartPulse };

function mapApp(r:any):AppItem{ return {
  id:r.id, name:r.name, developer:r.developer||'Developer', category:r.category||'Tools',
  tagline:r.tagline||'', description:r.description||r.tagline||'', icon:r.icon||'📱',
  iconUrl:r.icon_url||undefined, color:r.color||'#2EE59D', rating:Number(r.rating)||0,
  ratings:r.ratings_count||0, downloads:fmtCount(r.downloads_count), downloadsCount:r.downloads_count||0,
  size:r.size||'', version:r.version||'1.0', packageName:r.package_name||undefined,
  updated:r.updated_at?new Date(r.updated_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'',
  createdAt:r.created_at, tags:r.tags||[], apkUrl:r.apk_url||undefined, apkPath:r.apk_path||undefined, ownerId:r.owner_id||undefined,
  status:r.status, versionCode:r.version_code||undefined, minSdk:r.min_sdk||undefined,
  permissions:r.permissions||[], highRisk:r.high_risk||[], apkSha256:r.apk_sha256||undefined,
  certSha256:r.cert_sha256||undefined, scanStatus:r.scan_status||undefined, apkBucket:r.apk_bucket||'apks', featured:Boolean(r.featured),
  changelog:r.changelog||undefined, rejectionReason:r.rejection_reason||undefined,
  screenshots:(r.screenshots&&r.screenshots.length)?r.screenshots:['Preview'],
  screenshotUrls:r.screenshot_urls||[] }; }
const mapReview=(r:any):Review=>({id:r.id,appId:r.app_id,user:r.user_name||'Guest',stars:r.stars,text:r.text,
  date:r.created_at?new Date(r.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):''});
const mapBug=(r:any):BugReport=>({id:r.id,appId:r.app_id,title:r.title,detail:r.detail,severity:r.severity,status:r.status,
  date:r.created_at?new Date(r.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):''});

/* ---------- 1. Liquid Tabs ---------- */
function LiquidTabs({items,active,setActive}:{items:string[],active:string,setActive:(s:string)=>void}){
  const refs=useRef<Record<string,HTMLButtonElement|null>>({});
  const [pill,setPill]=useState({left:0,width:0});
  useEffect(()=>{ const el=refs.current[active]; if(el) setPill({left:el.offsetLeft,width:el.offsetWidth}); },[active,items]);
  return <div className="relative flex gap-1 p-1.5 rounded-full glass overflow-x-auto no-scrollbar max-w-full">
    <div className="absolute top-1.5 bottom-1.5 rounded-full bg-[#2EE59D] spring" style={{left:pill.left,width:pill.width,boxShadow:'0 6px 24px rgba(46,229,157,.45)'}}/>
    {items.map(c=><button key={c} ref={e=>{refs.current[c]=e}} onClick={()=>setActive(c)}
      className={`relative z-10 px-4 py-2 rounded-full text-[13px] font-bold whitespace-nowrap spring-fast active:scale-90 ${active===c?'text-black':'text-white/60'}`}>{c}</button>)}
  </div>;
}

/* ---------- 5. Liquid Rating ---------- */
function LiquidRating({value,onRate}:{value:number,onRate?:(n:number)=>void}){
  const [hover,setHover]=useState(0); const shown=hover||value;
  return <div className="flex items-center gap-1 flex-wrap" onMouseLeave={()=>setHover(0)}>
    {[1,2,3,4,5].map(n=><button key={n} disabled={!onRate} aria-label={`${n} star`}
      onMouseEnter={()=>setHover(n)} onClick={()=>onRate?.(n)}
      className="relative w-9 h-9 shrink-0 spring-fast active:scale-75" style={{transform:shown>=n?'scale(1.12) translateY(-2px)':'scale(1)'}}>
      <Star className="w-9 h-9 text-white/20" fill="currentColor"/>
      <span className="absolute inset-0 overflow-hidden spring" style={{height:shown>=n?'100%':'0%'}}>
        <Star className="w-9 h-9 text-[#FFC24D]" fill="#FFC24D" style={{filter:'drop-shadow(0 0 8px rgba(255,194,77,.7))'}}/>
      </span></button>)}
    <span className="ml-2 font-black text-lg">{shown?shown.toFixed(1):'0.0'}</span>
  </div>;
}

/* ---------- 8. Magnetic Save ---------- */
function MagneticSave({saved,onToggle}:{saved:boolean,onToggle:()=>void}){
  const ref=useRef<HTMLButtonElement>(null); const [t,setT]=useState('translate(0,0) scale(1)');
  return <button ref={ref} onClick={onToggle}
    onMouseMove={e=>{const r=ref.current!.getBoundingClientRect();const x=(e.clientX-r.left-r.width/2)*.3,y=(e.clientY-r.top-r.height/2)*.3;setT(`translate(${x}px,${y}px) scale(1.08)`)}}
    onMouseLeave={()=>setT('translate(0,0) scale(1)')}
    className={`spring-fast shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm ${saved?'bg-[#2EE59D] text-black':'glass text-white'}`}
    style={{transform:t}}>
    <Bookmark className={`w-4 h-4 spring-fast ${saved?'scale-125':''}`} fill={saved?'currentColor':'none'}/>{saved?'Saved':'Save'}
  </button>;
}

/* ---------- 3. Reaction Dock ---------- */
const REACTIONS=[{e:'❤️',c:'#FF4560'},{e:'🔥',c:'#FF8A2B'},{e:'⭐',c:'#FFD13B'},{e:'👍',c:'#3B9EFF'},{e:'🚀',c:'#A86EFF'}];
function ReactionDock({onReact}:{onReact:(e:string)=>void}){
  const [hover,setHover]=useState(-1); const [drops,setDrops]=useState<{id:number,e:string,x:number}[]>([]);
  return <div className="relative max-w-full">
    {drops.map(d=><span key={d.id} className="absolute -top-8 text-2xl drop-in pointer-events-none z-10" style={{left:d.x}}>{d.e}</span>)}
    <div className="flex items-end gap-2 p-2 rounded-[28px] glass w-fit max-w-full mx-auto" onMouseLeave={()=>setHover(-1)}>
      {REACTIONS.map((r,i)=>{const dist=hover<0?9:Math.abs(i-hover);const s=dist===0?1.45:dist===1?1.2:1;
        return <button key={r.e} aria-label="reaction" onMouseEnter={()=>setHover(i)}
          onClick={()=>{onReact(r.e);const id=Date.now()+i;setDrops(d=>[...d,{id,e:r.e,x:24+i*50}]);setTimeout(()=>setDrops(d=>d.filter(x=>x.id!==id)),900)}}
          className="w-11 h-11 shrink-0 rounded-full grid place-items-center text-[22px] spring-fast active:scale-90"
          style={{transform:`scale(${s}) translateY(${dist===0?-8:dist===1?-3:0}px)`,background:hover===i?r.c+'33':'rgba(255,255,255,.06)',boxShadow:hover===i?`0 10px 28px ${r.c}66`:'none'}}>{r.e}</button>})}
    </div></div>;
}

/* ---------- 7. Live Download (real signed link, no fake progress) ---------- */
function LiveDownload({app,onDone}:{app:AppItem,onDone:()=>void}){
  const [url,setUrl]=useState<string|null>(null);
  const [err,setErr]=useState(false);
  useEffect(()=>{ let live=true;
    (async()=>{ try{
      const m=app.apkUrl?.match(/\/storage\/v1\/object\/(?:public|sign)\/apks\/(.+)$/);
      const path=app.apkPath||(m?decodeURIComponent(m[1]):null);
      if(sb&&path){ const {data,error}=await sb.storage.from(app.apkBucket||'apks').createSignedUrl(path,300);
        if(error||!data?.signedUrl) throw error||new Error('no url');
        if(live){ setUrl(data.signedUrl); onDone(); } }
      else if(app.apkUrl){ if(live){ setUrl(app.apkUrl); onDone(); } }
      else if(live) setErr(true);
    }catch{ if(live) setErr(true); } })();
    return ()=>{live=false}; },[app.id]);
  return <div className="glass rounded-[28px] p-5 rise">
    <div className="flex items-center gap-4">
      <AppIcon app={app} size={56}/>
      <div className="flex-1 min-w-0"><p className="font-black truncate">{app.name}</p>
        <p className="text-white/50 text-xs">{err?'Download link nahi malyo — fari try karo':url?`Ready · ${app.size} · v${app.version} · link 5 minute valid`:'Secure download link banavu chhu…'}</p></div>
      <span className={`font-black text-xl shrink-0 spring ${url?'text-[#2EE59D]':''}`}>{url?<Check className="w-7 h-7"/>:<Download className="w-6 h-6 text-white/50"/>}</span>
    </div>
    {url&&<a href={url} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center gap-2 bg-[#2EE59D] text-black font-black py-3.5 rounded-full spring-fast active:scale-95 pop"><Download className="w-5 h-5"/> Open / Install</a>}
    {err&&<p className="mt-3 text-white/50 text-sm">Aa app nu download haji taiyaar nathi.</p>}
  </div>;
}

function AppIcon({app,size=56}:{app:AppItem,size?:number}){
  const [err,setErr]=useState(false);
  const initial=(app.name||'A').trim().charAt(0).toUpperCase();
  if(app.iconUrl&&!err) return <img src={app.iconUrl} alt={app.name} onError={()=>setErr(true)} className="rounded-[18px] object-cover shrink-0 bg-white/5" style={{width:size,height:size}}/>;
  return <div aria-label={app.name} className="rounded-[18px] grid place-items-center shrink-0 font-black text-black" style={{width:size,height:size,fontSize:size*0.44,background:`linear-gradient(145deg,#2EE59D,${app.color||'#2EE59D'})`,boxShadow:'0 6px 20px rgba(46,229,157,.35)'}}>{initial}</div>;
}
function Logo({size=40,className=''}:{size?:number,className?:string}){
  const [err,setErr]=useState(false);
  if(err) return <div className={`rounded-2xl grid place-items-center shrink-0 font-black text-black glow ${className}`} style={{width:size,height:size,fontSize:size*0.42,background:'linear-gradient(145deg,#2EE59D,#0B8F63)'}}>A</div>;
  return <img src="/logo.svg" onError={()=>setErr(true)} alt="AMITKODE" className={`rounded-2xl object-cover shrink-0 glow ${className}`} style={{width:size,height:size}}/>;
}

/* ---------- 6. Split Confirm ---------- */
function SplitConfirm({title,sub,confirmLabel,onConfirm,onCancel,danger}:{title:string,sub:string,confirmLabel:string,onConfirm:()=>void,onCancel:()=>void,danger?:boolean}){
  const [split,setSplit]=useState(false);
  useEffect(()=>{const t=setTimeout(()=>setSplit(true),60);return ()=>clearTimeout(t)},[]);
  return <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md grid place-items-end sm:place-items-center p-4" onClick={onCancel}>
    <div className="w-full max-w-sm glass-strong rounded-[32px] p-6 rise" onClick={e=>e.stopPropagation()}>
      <h3 className="font-black text-xl">{title}</h3><p className="text-white/55 text-sm mt-1">{sub}</p>
      <div className="mt-6 flex gap-3">
        <button onClick={onCancel} className="flex-1 py-4 rounded-full glass font-bold spring active:scale-95"
          style={{transform:split?'translateX(0)':'translateX(52%)',opacity:split?1:0}}>Cancel</button>
        <button onClick={onConfirm} className={`flex-1 py-4 rounded-full font-black spring active:scale-95 ${danger?'bg-[#FF5D73] text-white':'bg-[#2EE59D] text-black'}`}
          style={{transform:split?'translateX(0)':'translateX(-52%)',opacity:split?1:0}}>{confirmLabel}</button>
      </div></div></div>;
}

/* ---------- 9. Dynamic Island ---------- */
function DynamicIsland({msg}:{msg:string|null}){
  if(!msg) return null;
  return <div className="fixed top-3 left-1/2 z-[60] island-in max-w-[94vw]">
    <div className="flex items-center gap-3 bg-black border border-white/15 rounded-full pl-3 pr-5 py-2.5 shadow-2xl">
      <span className="w-8 h-8 shrink-0 rounded-full bg-[#2EE59D] grid place-items-center pop"><Bell className="w-4 h-4 text-black"/></span>
      <span className="font-bold text-sm truncate">{msg}</span>
      <span className="flex gap-1 shrink-0">{[0,1,2].map(i=><span key={i} className="w-1 rounded-full bg-[#2EE59D] floaty" style={{height:8+i*4,animationDelay:i*.15+'s'}}/>)}</span>
    </div></div>;
}

/* ---------- 2. OTP Fusion + 4. Face ID + Google ---------- */
function LoginScreen({notify}:{notify:(m:string)=>void}){
  const [mode,setMode]=useState<'google'|'otp'>('google');
  const [scan,setScan]=useState<'idle'|'scanning'|'done'>('idle');
  const [email,setEmail]=useState(''); const [sent,setSent]=useState(false);
  const [otp,setOtp]=useState<string[]>(['','','','','','']); const [fused,setFused]=useState(false);
  const [busy,setBusy]=useState(false);
  const google=async()=>{ setScan('scanning');
    if(!sb){ setScan('idle'); notify('Store haji configure nathi thayo'); return; }
    const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin}});
    if(error){ setScan('idle'); notify('Google login haji chalu nathi — Email OTP vapro 📩'); setMode('otp'); } };
  const sendOtp=async()=>{ if(!email.includes('@')){notify('Sacho email nakho');return}
    if(!sb){ notify('Store haji configure nathi thayo'); return; }
    setBusy(true); const {error}=await sb.auth.signInWithOtp({email}); setBusy(false);
    if(error) notify(error.message); else { setSent(true); notify('OTP email par moklyo 📩'); } };
  const verify=async(code:string)=>{ setFused(true);
    if(!sb){ setFused(false); notify('Store haji configure nathi thayo'); return; }
    const {error}=await sb.auth.verifyOtp({email,token:code,type:'email'});
    if(error){ setFused(false); notify('OTP khoto chhe, fari try karo'); } };
  const setDigit=(i:number,v:string)=>{const d=v.replace(/\D/g,'').slice(-1);const next=[...otp];next[i]=d;setOtp(next);
    if(d&&i<5)document.getElementById('otp-'+(i+1))?.focus();
    if(next.every(x=>x)) verify(next.join(''));};
  return <div className="max-w-sm mx-auto pt-8 rise px-1">
    <div className="text-center">
      <div className="flex justify-center"><Logo size={80}/></div>
      <h2 className="font-black text-2xl mt-4">Welcome</h2>
      <p className="text-white/50 text-sm">{sb?'Google ke email OTP thi login karo':'Store haji configure nathi thayo'}</p>
    </div>
    <div className="mt-6"><LiquidTabs items={['Google','Email OTP']} active={mode==='google'?'Google':'Email OTP'} setActive={s=>setMode(s==='Google'?'google':'otp')}/></div>
    {mode==='google'?<div className="mt-8 text-center">
      <button onClick={google} className="relative w-40 h-40 mx-auto rounded-[44px] glass grid place-items-center spring active:scale-95 overflow-hidden" aria-label="Google login">
        <ScanFace className={`w-24 h-24 spring ${scan==='done'?'text-[#2EE59D] scale-110':'text-white/85'}`} strokeWidth={1.2}/>
        {scan==='scanning'&&<span className="scanline absolute left-4 right-4 h-1 rounded-full bg-[#2EE59D]" style={{boxShadow:'0 0 24px #2EE59D'}}/>}
        {scan==='done'&&<span className="absolute inset-0 grid place-items-center bg-[#2EE59D]/15"><Check className="w-16 h-16 text-[#2EE59D] pop"/></span>}
      </button>
      <button onClick={google} className="mt-6 w-full bg-white text-black font-black py-4 rounded-full flex items-center justify-center gap-2 spring-fast active:scale-95">
        <Globe className="w-5 h-5"/> Continue with Google</button>
      <p className="text-white/40 text-xs mt-3">Face ID animation pachhi Google login khulshe</p>
    </div>:<div className="mt-8">
      <div className="relative">
        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40"/>
        <input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="tamaro@email.com"
          className="w-full glass rounded-full py-3.5 pl-12 pr-4 font-semibold placeholder:text-white/35"/>
      </div>
      {!sent?<button onClick={sendOtp} disabled={busy} className="mt-4 w-full bg-[#2EE59D] text-black font-black py-4 rounded-full spring-fast active:scale-95 disabled:opacity-40">{busy?'Moklu chhu…':'OTP Moklo'}</button>
      :<div className="mt-6 text-center">
        <div className="flex justify-center max-w-full" style={{gap:fused?0:8}}>
          {otp.map((d,i)=><input key={i} id={'otp-'+i} value={d} inputMode="numeric" aria-label={`OTP ${i+1}`} onChange={e=>setDigit(i,e.target.value)}
            onPaste={e=>{e.preventDefault();const code=e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);if(code.length===6){setOtp(code.split(''));verify(code)}}} className="w-11 h-16 sm:w-14 sm:h-20 text-center text-2xl font-black glass spring"
            style={{borderRadius:fused?(i===0?'20px 0 0 20px':i===5?'0 20px 20px 0':'0'):'20px',borderColor:d?'#2EE59D':undefined,transform:d?'scale(1.05)':'scale(1)',background:fused?'rgba(46,229,157,.16)':undefined}}/>)}
        </div>
        <p className="mt-4 font-bold">{fused?'Verified ✓':'Email ma aavelo 6-ank no OTP nakho'}</p>
        <button onClick={()=>{setOtp(['','','','','','']);setFused(false);setSent(false)}} className="text-[#2EE59D] text-sm font-bold mt-2">Fari moklo</button>
      </div>}
    </div>}
  </div>;
}

/* ---------- Cards & rows (no overlap: fixed icon, min-w-0 text) ---------- */
function AppCard({app,i,onOpen,saved,onSave}:{app:AppItem,i:number,onOpen:()=>void,saved:boolean,onSave:()=>void}){
  return <div role="button" tabIndex={0} aria-label={app.name} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')onOpen()}}
    className="glass rounded-[26px] p-4 rise spring-fast hover:-translate-y-1 active:scale-[.98] cursor-pointer"
    style={{animationDelay:(i%8)*60+'ms'}} onClick={onOpen}>
    <div className="flex items-start gap-3">
      <AppIcon app={app} size={56}/>
      <div className="flex-1 min-w-0">
        <p className="font-black truncate flex items-center gap-1">{app.name}{app.developer==='AMITKODE'&&<BadgeCheck className="w-4 h-4 text-[#2EE59D] shrink-0"/>}</p>
        <p className="text-white/45 text-xs truncate">{app.developer} · {app.category}</p>
        <p className="text-white/65 text-[13px] mt-1 line-clamp-2">{app.tagline}</p>
      </div>
      <button aria-label="save" onClick={e=>{e.stopPropagation();onSave()}} className="spring-fast active:scale-75 shrink-0 p-1">
        <Bookmark className={`w-5 h-5 ${saved?'text-[#2EE59D] scale-125':'text-white/35'}`} fill={saved?'#2EE59D':'none'}/></button>
    </div>
    <div className="flex items-center gap-3 mt-3 text-xs font-bold text-white/55 flex-wrap">
      <span className="flex items-center gap-1 text-[#FFC24D]"><Star className="w-3.5 h-3.5" fill="#FFC24D"/>{app.rating||'New'}</span>
      <span className="flex items-center gap-1"><Download className="w-3.5 h-3.5"/>{app.downloads}</span>
      <span>{app.size}</span><span className="ml-auto text-[#2EE59D] font-black">GET</span>
    </div>
  </div>;
}
function AppRow({app,onOpen}:{app:AppItem,onOpen:()=>void}){
  return <button onClick={onOpen} className="w-full glass rounded-[22px] p-3 flex items-center gap-3 text-left rise spring-fast active:scale-[.98]">
    <AppIcon app={app} size={52}/>
    <span className="flex-1 min-w-0">
      <span className="font-black truncate flex items-center gap-1">{app.name}{app.developer==='AMITKODE'&&<BadgeCheck className="w-4 h-4 text-[#2EE59D] shrink-0"/>}</span>
      <span className="block text-white/45 text-xs truncate">{app.category} · {app.size} · ⭐ {app.rating||'New'} · ⬇ {app.downloads}</span>
    </span>
    <span className="shrink-0 w-10 h-10 rounded-full bg-[#2EE59D] text-black grid place-items-center"><Download className="w-5 h-5"/></span>
  </button>;
}
function Rail({title,icon:Icon,apps,onOpen,onSeeAll}:{title:string,icon:any,apps:AppItem[],onOpen:(a:AppItem)=>void,onSeeAll:()=>void}){
  if(!apps.length) return null;
  return <section className="mt-7">
    <div className="flex items-center gap-2 mb-3">
      <span className="w-8 h-8 rounded-xl bg-[#2EE59D]/15 grid place-items-center shrink-0"><Icon className="w-[18px] h-[18px] text-[#2EE59D]"/></span>
      <h3 className="font-black text-[17px] flex-1 truncate">{title}</h3>
      <button onClick={onSeeAll} className="text-[#2EE59D] text-sm font-black shrink-0 flex items-center">See all <ChevronRight className="w-4 h-4"/></button>
    </div>
    <div className="space-y-2.5">{apps.slice(0,4).map(a=><AppRow key={a.id} app={a} onOpen={()=>onOpen(a)}/>)}</div>
  </section>;
}

export default function Page(){
  const [view,setView]=useState<View>('home');
  const [apps,setApps]=useState<AppItem[]>([]);
  const [reviews,setReviews]=useState<Review[]>([]);
  const [bugs,setBugs]=useState<BugReport[]>([]);
  const [saved,setSaved]=useState<string[]>([]);
  const [user,setUser]=useState<string|null>(null);
  const [userId,setUserId]=useState<string|null>(null);
  const [isAdmin,setIsAdmin]=useState(false);
  const [isBanned,setIsBanned]=useState(false);
  const [platform,setPlatform]=useState<{maintenance:boolean,uploads:boolean}>({maintenance:false,uploads:true});
  const [cat,setCat]=useState('All'); const [query,setQuery]=useState(''); const [sort,setSort]=useState('Popular');
  const [current,setCurrent]=useState<AppItem|null>(null);
  const [island,setIsland]=useState<string|null>(null);
  const [confirm,setConfirm]=useState<null|{title:string,sub:string,label:string,danger?:boolean,fn:()=>void}>(null);
  const [downloading,setDownloading]=useState<AppItem|null>(null);
  const [loading,setLoading]=useState(true);
  const [authChecked,setAuthChecked]=useState(false);
  const [loadError,setLoadError]=useState(false);
  const [reactions,setReactions]=useState<Record<string,number>>({});
  const [follows,setFollows]=useState<string[]>([]);
  const [notifs,setNotifs]=useState<any[]>([]);
  const [showNotifs,setShowNotifs]=useState(false);
  const [helpful,setHelpful]=useState<Record<string,number>>({});
  const [myHelpful,setMyHelpful]=useState<string[]>([]);
  const [replies,setReplies]=useState<any[]>([]);
  const islandTimer=useRef<any>(null);
  const notify=useCallback((m:string)=>{setIsland(m);clearTimeout(islandTimer.current);islandTimer.current=setTimeout(()=>setIsland(null),3400)},[]);
  const go=(v:View)=>{setView(v);if(typeof window!=='undefined')window.scrollTo({top:0,behavior:'smooth'})};

  const loadRemote=useCallback(async()=>{
    if(!sb) return;
    const {data:{session}}=await sb.auth.getSession();
    if(!session){ setApps([]); setReviews([]); setBugs([]); setLoading(false); return; }
    sb.from('platform_settings').select('*').eq('id',1).maybeSingle()
      .then(({data})=>{ if(data) setPlatform({maintenance:Boolean(data.maintenance_mode),uploads:data.uploads_enabled!==false}); });
    const [a,r,b]=await Promise.all([
      sb.from('apps').select('*').order('created_at',{ascending:false}),
      sb.from('reviews').select('*').order('created_at',{ascending:false}).limit(200),
      sb.from('bug_reports').select('*').order('created_at',{ascending:false}).limit(200)]);
    if(a.error){ setLoadError(true); setLoading(false); return; }
    setLoadError(false);
    if(a.data) setApps(a.data.map(mapApp));
    if(r.data) setReviews(r.data.map(mapReview));
    if(b.data) setBugs(b.data.map(mapBug));
    setLoading(false);
    // Phase 4 (graceful if SQL not run yet)
    try{
      const [fl,nt,hp,rp]=await Promise.all([
        sb.from('follows').select('developer_id').eq('follower_id',session.user.id),
        sb.from('notifications').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(30),
        sb.from('review_helpful').select('review_id,user_id'),
        sb.from('review_replies').select('*').order('created_at',{ascending:true})]);
      if(fl.data) setFollows(fl.data.map((x:any)=>x.developer_id));
      if(nt.data) setNotifs(nt.data);
      if(hp.data){ const c:Record<string,number>={}; hp.data.forEach((x:any)=>c[x.review_id]=(c[x.review_id]||0)+1);
        setHelpful(c); setMyHelpful(hp.data.filter((x:any)=>x.user_id===session.user.id).map((x:any)=>x.review_id)); }
      if(rp.data) setReplies(rp.data);
    }catch{}
  },[]);

  useEffect(()=>{
    if(!sb){ setAuthChecked(true); setLoading(false); return; }
    loadRemote();
    const applySession=async(session:any)=>{
      const u=session?.user;
      setAuthChecked(true);
      if(!u){ setUser(null); setUserId(null); setIsAdmin(false); setIsBanned(false); setApps([]); setReviews([]); setBugs([]); setSaved([]); setLoading(false); return; }
      setUserId(u.id);
      setUser(u.user_metadata?.full_name||u.user_metadata?.name||(u.email||'User').split('@')[0]);
      const {data:prof}=await sb.from('profiles').select('*').eq('id',u.id).maybeSingle();
      if(prof){ if(prof.display_name) setUser(prof.display_name); setIsAdmin(Boolean(prof.is_admin)); setIsBanned(Boolean(prof.is_banned)); }
      const {data:sv}=await sb.from('saved_apps').select('app_id').eq('user_id',u.id);
      if(sv) setSaved(sv.map((x:any)=>x.app_id));
      loadRemote();
    };
    sb.auth.getSession().then(({data})=>applySession(data.session));
    const {data:sub}=sb.auth.onAuthStateChange((_e,session)=>applySession(session));
    const ch=sb.channel('store-live')
      .on('postgres_changes',{event:'*',schema:'public',table:'apps'},()=>loadRemote())
      .on('postgres_changes',{event:'*',schema:'public',table:'reviews'},()=>loadRemote())
      .on('postgres_changes',{event:'*',schema:'public',table:'bug_reports'},()=>loadRemote())
      .subscribe();
    return ()=>{ sub.subscription.unsubscribe(); sb.removeChannel(ch); };
  },[loadRemote]);


  useEffect(()=>{ if(userId&&apps.length===0) loadRemote(); },[userId]);
  const approved=useMemo(()=>apps.filter(a=>a.status==='approved'),[apps]);
  const match=(a:AppItem)=>(cat==='All'||a.category===cat)&&(a.name+a.developer+a.tagline+a.category+a.tags.join(' ')).toLowerCase().includes(query.toLowerCase());
  const filtered=approved.filter(match);
  const sortedApps=useMemo(()=>{ const list=[...filtered];
    if(sort==='Popular') list.sort((x,y)=>(y.downloadsCount||0)-(x.downloadsCount||0));
    if(sort==='Top Rated') list.sort((x,y)=>y.rating-x.rating);
    if(sort==='Newest') list.sort((x,y)=>String(y.createdAt||'').localeCompare(String(x.createdAt||'')));
    return list; },[filtered,sort]);
  const trending=[...approved].sort((x,y)=>(y.downloadsCount||0)-(x.downloadsCount||0));
  const topRated=[...approved].sort((x,y)=>y.rating-x.rating);
  const newest=[...approved].sort((x,y)=>String(y.createdAt||'').localeCompare(String(x.createdAt||'')));
  const featured=approved.find(a=>a.featured)||approved.find(a=>a.developer==='AMITKODE')||approved[0];
  const catCount=(c:string)=>c==='All'?approved.length:approved.filter(a=>a.category===c).length;

  const toggleSave=async(id:string)=>{
    if(sb&&!userId){ notify('Save karva login karo'); go('login'); return; }
    const has=saved.includes(id);
    setSaved(s=>has?s.filter(x=>x!==id):[...s,id]); notify(has?'Saved mathi kadhyu':'Saved ✓');
    if(sb&&userId&&isUuid(id)){ if(has) await sb.from('saved_apps').delete().eq('user_id',userId).eq('app_id',id);
      else await sb.from('saved_apps').insert({user_id:userId,app_id:id}); }
  };
  const openApp=(a:AppItem)=>{setCurrent(a);setDownloading(null);try{history.replaceState(null,'','?app='+a.id)}catch{} go('detail')};
  const doDownload=async(a:AppItem)=>{
    setDownloading(a);
    if(sb&&isUuid(a.id)){ const {data}=await sb.rpc('increment_download',{p_app_id:a.id});
      if(typeof data==='number') setApps(xs=>xs.map(x=>x.id===a.id?{...x,downloadsCount:data,downloads:fmtCount(data)}:x)); }
  };
  const logout=async()=>{ if(sb) await sb.auth.signOut(); setUser(null); setUserId(null); setIsAdmin(false); notify('Logout thai gayu'); go('home'); };

  useEffect(()=>{ if(!user||!apps.length||current) return;
    const id=new URLSearchParams(window.location.search).get('app');
    const found=id&&apps.find(a=>a.id===id&&a.status==='approved');
    if(found){ setCurrent(found); setView('detail'); } },[apps,user]);
  const nav:[View,string,any][]=[['home','Home',Home],['apps','Apps',Compass],['search','Search',Search],['categories','Categories',LayoutGrid],['menu','Menu',Menu]];

  if(user&&!isAdmin&&(isBanned||platform.maintenance)) return <div className="min-h-screen max-w-md mx-auto px-4 pt-32 text-center rise">
    <p className="text-6xl">{isBanned?'⛔':'🛠️'}</p>
    <h2 className="font-black text-2xl mt-4">{isBanned?'Account banned chhe':'Maintenance chalu chhe'}</h2>
    <p className="text-white/55 text-sm mt-3">{isBanned?'Tamara account par pratibandh mukayo chhe. Prashna hoy to Telegram par sampark karo.':'Store hamna update thay chhe. Thodi vaar pachhi fari aavo.'}</p>
    <button onClick={logout} className="mt-6 glass px-6 py-3 rounded-full font-black spring-fast active:scale-95">Logout</button></div>;

  return <div className="min-h-screen max-w-3xl mx-auto px-4 pb-36 relative overflow-x-clip">
    <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 rounded-full opacity-25" style={{background:'radial-gradient(circle,#2EE59D55,transparent 65%)'}}/>
    <div className="pointer-events-none fixed top-1/3 -right-40 w-96 h-96 rounded-full opacity-15" style={{background:'radial-gradient(circle,#38BDF855,transparent 65%)'}}/>
    <DynamicIsland msg={island}/>
    {confirm&&<SplitConfirm title={confirm.title} sub={confirm.sub} confirmLabel={confirm.label} danger={confirm.danger}
      onCancel={()=>setConfirm(null)} onConfirm={()=>{confirm.fn();setConfirm(null)}}/>}

    <header className="sticky top-0 z-40 -mx-4 px-4 pt-4 pb-3" style={{background:'linear-gradient(#050505 78%,transparent)'}}>
      <div className="flex items-center gap-2">
        <Logo size={40}/>
        <div className="flex-1 min-w-0">
          <h1 className="font-black text-[13px] leading-tight tracking-tight">COMMUNITY<br/><span className="text-[#2EE59D]">APP STORE</span></h1>
          <p className="text-white/45 text-[10px] font-semibold truncate">by AMITKODE · {sb?'Live · Supabase':'Not configured'}</p>
        </div>
        {user&&<><button aria-label="publish" onClick={()=>go('upload')} className="w-10 h-10 shrink-0 rounded-full bg-[#2EE59D] text-black grid place-items-center spring-fast active:scale-90"><Plus className="w-5 h-5"/></button>
        <button aria-label="notifications" onClick={()=>setShowNotifs(v=>!v)} className="glass w-10 h-10 shrink-0 rounded-full grid place-items-center spring-fast active:scale-90 relative">
          <Bell className="w-5 h-5"/>{notifs.some(n=>!n.is_read)&&<span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF5D73] text-white text-[10px] font-black grid place-items-center pop">{notifs.filter(n=>!n.is_read).length}</span>}
        </button>
        {isAdmin&&<button aria-label="admin" onClick={()=>go('admin')} className="glass w-10 h-10 shrink-0 rounded-full grid place-items-center spring-fast active:scale-90"><ShieldCheck className="w-5 h-5"/></button>}</>}
        <button onClick={()=>user?go('profile'):go('login')} className="spring-fast active:scale-90 shrink-0">
          {user?<span className="w-10 h-10 rounded-full bg-[#2EE59D] text-black font-black grid place-items-center">{user[0]}</span>
               :<span className="px-3.5 py-2.5 rounded-full bg-[#2EE59D] text-black font-black text-sm">Login</span>}
        </button>
      </div>
      {!isSupabaseConfigured&&<div className="mt-3 rounded-2xl px-4 py-2.5 text-[12px] font-bold bg-[#FF5D73]/15 border border-[#FF5D73]/40 text-[#FDA4AF]">
        ⚠️ Store haji configure nathi thayo — thodi vaar pachhi try karo.
      </div>}
    </header>

{user&&showNotifs&&<div className="glass-strong rounded-[26px] p-4 mb-4 rise">
      <div className="flex items-center gap-2"><p className="font-black flex-1">Notifications</p>
        <button onClick={async()=>{setNotifs(ns=>ns.map(n=>({...n,is_read:true})));setShowNotifs(false);
          if(sb&&userId) await sb.from('notifications').update({is_read:true}).eq('user_id',userId).eq('is_read',false);}}
          className="text-[#2EE59D] text-xs font-black shrink-0">Badha read</button></div>
      <div className="space-y-2 mt-3 max-h-72 overflow-y-auto">
        {notifs.map(n=><div key={n.id} className={`rounded-2xl p-3 ${n.is_read?'bg-white/5':'bg-[#2EE59D]/10 border border-[#2EE59D]/30'}`}>
          <p className="font-bold text-sm">{n.title}</p>{n.body&&<p className="text-white/55 text-xs mt-0.5 break-words">{n.body}</p>}
          <p className="text-white/35 text-[11px] mt-1">{n.created_at?new Date(n.created_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''}</p></div>)}
        {notifs.length===0&&<p className="text-white/45 text-sm">Haji notification nathi. App approve/reject thay ke review aave tyare ahiya dekhashe.</p>}
      </div></div>}
    {!authChecked&&<div className="pt-20 text-center rise"><div className="skeleton w-20 h-20 rounded-[24px] mx-auto"/><p className="font-black mt-4">Loading…</p></div>}
    {authChecked&&!user&&view!=='login'&&<GuestGate goLogin={()=>go('login')}/>}
    {view==='login'&&<LoginScreen notify={notify}/>}

    {user&&view==='home'&&<>
      {loadError&&<div className="rounded-2xl px-4 py-3 mb-4 text-sm font-bold bg-[#FF5D73]/15 border border-[#FF5D73]/40 text-[#FDA4AF] flex items-center gap-3">
        <span className="flex-1">Data load nahi thayo — internet check karo</span>
        <button onClick={()=>{setLoading(true);loadRemote()}} className="bg-[#FF5D73] text-white px-4 py-2 rounded-full font-black shrink-0">Retry</button></div>}
      <button onClick={()=>go('search')} className="w-full glass rounded-full py-3.5 px-5 flex items-center gap-3 text-white/40 font-semibold rise spring-fast active:scale-[.99]">
        <Search className="w-5 h-5 shrink-0"/><span className="truncate">Search apps, games, tools…</span></button>
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        {[[String(approved.length),'Apps'],[String(CATEGORIES.length-1),'Categories'],['100%','Free']].map(([v,l])=>
          <div key={l} className="glass rounded-2xl py-3 rise"><p className="font-black text-[#2EE59D]">{v}</p><p className="text-white/45 text-[11px] font-bold">{l}</p></div>)}
      </div>
      {featured&&<section className="mt-5 rounded-[32px] p-6 relative overflow-hidden rise cursor-pointer spring-fast active:scale-[.99]" onClick={()=>openApp(featured)}
        style={{background:'linear-gradient(140deg,#0B2E1F,#071510 55%,#050505)',border:'1px solid rgba(46,229,157,.35)'}}>
        <span className="text-[11px] font-black tracking-[.2em] text-[#2EE59D] flex items-center gap-1"><Sparkles className="w-3.5 h-3.5"/> FEATURED</span>
        <div className="flex items-center gap-4 mt-3">
          <div className="floaty shrink-0"><AppIcon app={featured} size={72}/></div>
          <div className="min-w-0"><h2 className="font-black text-2xl leading-tight break-words">{featured.name}</h2>
          <p className="text-white/60 text-sm line-clamp-2">{featured.tagline}</p></div>
        </div>
        <span className="inline-flex items-center gap-2 mt-5 bg-[#2EE59D] text-black font-black px-5 py-2.5 rounded-full"><Download className="w-4 h-4"/> Get App</span>
      </section>}
      <div className="mt-5"><LiquidTabs items={CATEGORIES} active={cat} setActive={c=>{setCat(c);setQuery('');go('apps')}}/></div>
      {loading?<div className="grid sm:grid-cols-2 gap-3 mt-6">{[1,2,3,4].map(i=><div key={i} className="skeleton rounded-[26px] h-32"/>)}</div>
      :<>
        <Rail title="Trending Now" icon={TrendingUp} apps={trending} onOpen={openApp} onSeeAll={()=>{setSort('Popular');go('apps')}}/>
        <Rail title="Popular Apps" icon={Trophy} apps={topRated} onOpen={openApp} onSeeAll={()=>{setSort('Top Rated');go('apps')}}/>
        <Rail title="New Releases" icon={Clock} apps={newest} onOpen={openApp} onSeeAll={()=>{setSort('Newest');go('apps')}}/>
      </>}
    </>}

    {user&&(view==='apps'||view==='search')&&<>
      <div className="relative rise">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40"/>
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Apps, games, AI tools shodho…" autoFocus={view==='search'}
          className="w-full glass rounded-full py-3.5 pl-12 pr-11 font-semibold placeholder:text-white/35"/>
        {query&&<button aria-label="clear" onClick={()=>setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/10 grid place-items-center pop"><X className="w-4 h-4"/></button>}
      </div>
      {view==='search'&&!query&&<div className="mt-5 rise"><p className="font-black mb-3">Popular searches</p>
        <div className="flex flex-wrap gap-2">{['AI','Game','Music','8D','Video','Tools','Survival','Photo'].map(s=>
          <button key={s} onClick={()=>setQuery(s)} className="glass px-4 py-2 rounded-full font-bold text-sm spring-fast active:scale-90">{s}</button>)}</div></div>}
      <div className="mt-4"><LiquidTabs items={CATEGORIES} active={cat} setActive={setCat}/></div>
      <div className="mt-3"><LiquidTabs items={['Popular','Newest','Top Rated']} active={sort} setActive={setSort}/></div>
      <h3 className="font-black text-lg mt-6 mb-3 flex items-center gap-2"><Zap className="w-5 h-5 text-[#2EE59D] shrink-0"/>
        <span className="truncate">{cat==='All'?'Badha Apps':cat}</span><span className="text-white/35 text-sm font-bold">({sortedApps.length})</span></h3>
      {loading?<div className="grid sm:grid-cols-2 gap-3">{[1,2,3,4].map(i=><div key={i} className="skeleton rounded-[26px] h-32"/>)}</div>
      :sortedApps.length===0?<div className="text-center py-16 rise"><p className="text-5xl">🔍</p><p className="font-black mt-3">Kai malyu nahi</p><p className="text-white/45 text-sm">Biju naam try karo</p>
        <button onClick={()=>{setQuery('');setCat('All')}} className="mt-4 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">Search Clear Karo</button></div>
      :<div className="grid sm:grid-cols-2 gap-3">{sortedApps.map((a,i)=><AppCard key={a.id} app={a} i={i} saved={saved.includes(a.id)} onSave={()=>toggleSave(a.id)} onOpen={()=>openApp(a)}/>)}</div>}
    </>}

    {user&&view==='categories'&&<div className="pt-2 rise">
      <h2 className="font-black text-xl">Categories</h2>
      <div className="grid grid-cols-2 gap-3 mt-4">
        {CATEGORIES.map(c=>{const Icon=CAT_ICONS[c]||LayoutGrid;return <button key={c} onClick={()=>{setCat(c);setQuery('');go('apps')}}
          className="glass rounded-[26px] p-5 text-left spring-fast active:scale-95 rise">
          <span className="w-12 h-12 rounded-2xl bg-[#2EE59D]/15 grid place-items-center"><Icon className="w-6 h-6 text-[#2EE59D]"/></span>
          <p className="font-black mt-3">{c}</p><p className="text-white/45 text-xs font-bold">{catCount(c)} apps</p></button>})}
      </div>
    </div>}

    {user&&view==='menu'&&<MenuView user={user} isAdmin={isAdmin} savedCount={saved.length} go={go} notify={notify}
      pending={apps.filter(a=>a.status==='pending').length}
      onLogout={()=>setConfirm({title:'Logout karvu chhe?',sub:'Fari login kari shakso game tyare.',label:'Logout',danger:true,fn:logout})}/>}

    {user&&view==='detail'&&current&&<Detail app={apps.find(a=>a.id===current.id)||current}
      reviews={reviews.filter(r=>r.appId===current.id)} bugs={bugs.filter(b=>b.appId===current.id)}
      more={approved.filter(a=>a.developer===current.developer&&a.id!==current.id)}
      saved={saved.includes(current.id)} onSave={()=>toggleSave(current.id)} back={()=>go('home')} openApp={openApp}
      downloading={downloading} onDownload={()=>setConfirm({title:`${current.name} download karvu?`,sub:`${current.size} · v${current.version} · ${current.developer}`,label:'Download',fn:()=>doDownload(current)})}
      notify={notify} setConfirm={setConfirm}
      reactionCount={reactions[current.id]||0}
      onReact={async(e:string)=>{setReactions(r=>({...r,[current.id]:(r[current.id]||0)+1}));
        if(sb&&isUuid(current.id)) await sb.from('reactions').insert({app_id:current.id,user_id:userId,emoji:e});}}
      addReview={async(stars:number,text:string)=>{
        if(sb&&isUuid(current.id)){ if(!userId){notify('Review mate login karo');go('login');return;}
          const {error}=await sb.from('reviews').upsert({app_id:current.id,user_id:userId,user_name:user||'User',stars,text},{onConflict:'app_id,user_id'});
          if(error){notify(error.message);return;} loadRemote(); }
        else { notify('Review nahi mukayo — login check karo'); return; }
        notify('Review mukai gayo ⭐');}}
      following={current.ownerId?follows.includes(current.ownerId):false}
      onFollow={async()=>{ if(!current.ownerId||current.ownerId===userId) return;
        const devId=current.ownerId; const has=follows.includes(devId);
        setFollows(f=>has?f.filter(x=>x!==devId):[...f,devId]);
        notify(has?'Unfollow karyu':`${current.developer} ne follow karyu ✓`);
        if(sb&&userId){ const r=has?await sb.from('follows').delete().eq('follower_id',userId).eq('developer_id',devId)
          :await sb.from('follows').insert({follower_id:userId,developer_id:devId});
          if(r.error) notify('Follow setup haji pending chhe'); } }}
      onReport={async(category:string,detail:string)=>{
        if(!sb||!userId||!isUuid(current.id)){notify('Report mate login karo');return false;}
        const {error}=await sb.from('app_reports').insert({app_id:current.id,reporter_id:userId,category,detail});
        if(error){notify(error.message.includes('relation')||error.message.includes('schema')?'Report setup haji pending chhe':error.message);return false;}
        notify('Report moklai gayo — admin check karshe ✓'); return true; }}
      helpful={helpful} myHelpful={myHelpful} replies={replies} userId={userId}
      onHelpful={async(reviewId:string)=>{ const has=myHelpful.includes(reviewId);
        setMyHelpful(m=>has?m.filter(x=>x!==reviewId):[...m,reviewId]);
        setHelpful(h=>({...h,[reviewId]:Math.max(0,(h[reviewId]||0)+(has?-1:1))}));
        if(sb&&userId){ const r=has?await sb.from('review_helpful').delete().eq('review_id',reviewId).eq('user_id',userId)
          :await sb.from('review_helpful').insert({review_id:reviewId,user_id:userId});
          if(r.error) notify('Helpful setup haji pending chhe'); } }}
      onReply={async(reviewId:string,text:string)=>{
        if(!sb||!userId) return;
        const {error}=await sb.from('review_replies').insert({review_id:reviewId,developer_id:userId,text});
        if(error){notify('Reply fail: '+error.message);return;} loadRemote(); notify('Reply mukai gayo ✓'); }}
      addBug={async(title:string,detail:string,severity:string)=>{
        if(sb&&isUuid(current.id)){ const {error}=await sb.from('bug_reports').insert({app_id:current.id,user_id:userId,title,detail,severity});
          if(error){notify(error.message);return;} loadRemote(); }
        else { notify('Bug report nahi moklayo — login check karo'); return; }
        notify('Bug report moklai gayo 🐛');}}/>}

    {user&&view==='upload'&&!platform.uploads&&!isAdmin&&<div className="pt-16 text-center rise"><p className="text-5xl">⏸️</p><h2 className="font-black text-xl mt-3">Uploads hamna bandh chhe</h2><p className="text-white/50 text-sm mt-2">Thodi vaar pachhi fari try karo.</p></div>}
    {user&&view==='upload'&&(platform.uploads||isAdmin)&&<UploadForm user={user} userId={userId} goLogin={()=>go('login')} notify={notify}
      onDone={async()=>{ await loadRemote();
        notify('App admin approval ma gayo ✓'); go('profile'); }}/>}

    {user&&(view==='profile'||view==='saved')&&<div className="pt-4 rise">
      <div className="glass rounded-[32px] p-6 text-center">
        <span className="w-20 h-20 rounded-full bg-[#2EE59D] text-black font-black text-3xl grid place-items-center mx-auto glow">{(user||'G')[0]}</span>
        <h2 className="font-black text-xl mt-3">{user||'Guest'}{isAdmin&&<span className="ml-2 text-xs bg-[#2EE59D] text-black px-2 py-1 rounded-full align-middle">ADMIN</span>}</h2>
        <p className="text-white/45 text-sm">{user?'Developer':'Login karo tamara apps mate'}</p>
        <div className="grid grid-cols-4 gap-2 mt-5 text-center">
          {[[apps.filter(a=>a.ownerId===userId||a.developer===user).length,'Submitted'],
            [apps.filter(a=>(a.ownerId===userId||a.developer===user)&&a.status==='approved').length,'Published'],
            [fmtCount(apps.filter(a=>a.ownerId===userId||a.developer===user).reduce((s,a)=>s+(a.downloadsCount||0),0)),'Downloads'],
            [apps.filter(a=>(a.ownerId===userId||a.developer===user)&&a.status==='pending').length,'Pending']].map(([v,l])=>
            <div key={l as string} className="bg-white/5 rounded-2xl py-3 px-1"><p className="font-black">{v}</p><p className="text-white/40 text-[10px] font-bold truncate">{l}</p></div>)}
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={()=>go('upload')} className="flex-1 bg-[#2EE59D] text-black font-black py-3.5 rounded-full spring-fast active:scale-95 flex items-center justify-center gap-2"><Upload className="w-4 h-4"/>Submit App</button>
          {user?<button onClick={()=>setConfirm({title:'Logout karvu chhe?',sub:'Fari login kari shakso.',label:'Logout',danger:true,fn:logout})}
            className="glass px-5 py-3.5 rounded-full font-bold spring-fast active:scale-95 flex items-center gap-2"><LogOut className="w-4 h-4"/>Logout</button>
          :<button onClick={()=>go('login')} className="glass px-6 py-3.5 rounded-full font-black spring-fast active:scale-95">Login</button>}
        </div>
      </div>
      <h3 className="font-black mt-6 mb-3">Wishlist / Saved Apps ({saved.length})</h3>
      <div className="grid sm:grid-cols-2 gap-3">{approved.filter(a=>saved.includes(a.id)).map((a,i)=><AppCard key={a.id} app={a} i={i} saved onSave={()=>toggleSave(a.id)} onOpen={()=>openApp(a)}/>)}</div>
      {saved.length===0&&<p className="text-white/40 text-sm">Haji kai save karyu nathi.</p>}
      {apps.filter(a=>a.ownerId===userId).length>0&&<>
      <h3 className="font-black mt-7 mb-3">Developer Dashboard 📊</h3>
      <div className="glass rounded-[26px] p-5 space-y-3">
        {apps.filter(a=>a.ownerId===userId).map(a=>{const max=Math.max(1,...apps.filter(x=>x.ownerId===userId).map(x=>x.downloadsCount||0));
          return <div key={a.id}>
            <div className="flex items-center gap-2 text-sm"><span className="font-bold flex-1 min-w-0 truncate">{a.name}</span>
              <span className="text-white/50 font-bold shrink-0">⬇ {a.downloads} · ⭐ {a.rating||'New'}</span></div>
            <div className="h-2.5 rounded-full bg-white/10 mt-1.5 overflow-hidden">
              <div className="h-full rounded-full bg-[#2EE59D] spring" style={{width:Math.max(4,((a.downloadsCount||0)/max)*100)+'%'}}/></div>
          </div>})}
        <p className="text-white/40 text-xs">Downloads bar · Rating darek app ni bajuma</p>
      </div>
      <h3 className="font-black mt-6 mb-3">Bug Inbox ({bugs.filter(b=>apps.some(a=>a.id===b.appId&&a.ownerId===userId)).length})</h3>
      <div className="space-y-2">{bugs.filter(b=>apps.some(a=>a.id===b.appId&&a.ownerId===userId)).slice(0,10).map(b=>
        <div key={b.id} className="glass rounded-2xl p-4 flex gap-3"><Bug className="w-5 h-5 text-[#FF5D73] shrink-0"/>
          <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{b.title}</p>
          <p className="text-white/45 text-xs line-clamp-2">{b.detail}</p></div>
          <span className="text-xs font-black text-[#2EE59D] shrink-0">{b.status}</span></div>)}
        {bugs.filter(b=>apps.some(a=>a.id===b.appId&&a.ownerId===userId)).length===0&&<p className="text-white/40 text-sm">Bug inbox khali chhe ✓</p>}</div>
      </>}
      <h3 className="font-black mt-6 mb-3">Mara Submissions</h3>
      <div className="space-y-2">{apps.filter(a=>a.ownerId===userId||a.developer===user).map(a=><button key={a.id} onClick={()=>openApp(a)} className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left spring-fast active:scale-[.98]">
        <AppIcon app={a} size={44}/><span className="font-bold flex-1 min-w-0 truncate">{a.name}</span>
        <span className="min-w-0"><span className={`text-xs font-black px-3 py-1 rounded-full shrink-0 ${a.status==='approved'?'bg-[#2EE59D]/20 text-[#2EE59D]':a.status==='rejected'?'bg-[#FF5D73]/20 text-[#FF8FA0]':'bg-[#FBBF24]/20 text-[#FBBF24]'}`}>{a.status}</span>
        {a.rejectionReason&&<span className="block text-[#FF8FA0] text-[11px] font-bold mt-1 break-words">{a.rejectionReason}</span>}
        {a.status==='rejected'&&<span className="block text-white/40 text-[11px] font-bold">Sudhari ne Submit App thi fari moklo</span>}</span></button>)}
      {apps.filter(a=>a.ownerId===userId||a.developer===user).length===0&&<p className="text-white/40 text-sm">Haji app submit karyo nathi.</p>}</div>
    </div>}

    {user&&view==='admin'&&<AdminView apps={apps} bugs={bugs} isAdmin={isAdmin} user={user} go={go} notify={notify} setConfirm={setConfirm}
      onApprove={async(a:AppItem)=>{ if(sb&&isUuid(a.id)){
          const pkg=(a.packageName||'').trim().toLowerCase();
          const clash=pkg?apps.find(x=>x.id!==a.id&&x.status==='approved'&&(x.packageName||'').trim().toLowerCase()===pkg):null;
          if(clash){ const {error:e1,data:d1}=await sb.from('apps').update({status:'suspended',featured:false}).eq('id',clash.id).select('id');
            if(e1||!d1?.length){notify('Junu app suspend fail: '+(e1?e1.message:'koi row update nahi'));return;} }
          const {error,data}=await sb.from('apps').update({status:'approved'}).eq('id',a.id).select('id');
          if(error||!data?.length){ notify('Approve fail: '+(error?error.message+(error.code?' ('+error.code+')':''):'koi row update nahi — RLS check karo'));
            if(clash) await sb.from('apps').update({status:'approved'}).eq('id',clash.id);
            loadRemote(); return; }
          loadRemote(); }
        else { notify('Approve nahi thayu — admin login check karo'); return; }
        notify(`${a.name} live thai gayu 🎉`); }}
      onReject={async(a:AppItem)=>{ if(sb&&isUuid(a.id)){ const {error}=await sb.from('apps').update({status:'rejected'}).eq('id',a.id);
          if(error){notify('Reject fail: '+error.message);return;} loadRemote(); }
        else { notify('Reject nahi thayu — admin login check karo'); return; }
        notify('App reject thayo'); }}/>}

    <footer className="mt-14 glass rounded-[28px] p-5 text-center">
      <p className="font-black">AMITKODE ne support karo ⚡</p>
      <p className="text-white/45 text-xs mt-1">Instagram @amitkode.dev · YouTube @theamitkode</p>
      <div className="flex justify-center gap-2 mt-4 flex-wrap">
        <a href="https://youtube.com/@oneshot_ytss?si=FCcjdiobOz5Yz4R4x" target="_blank" rel="noreferrer" className="glass px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 spring-fast active:scale-90"><Youtube className="w-4 h-4 text-[#FF5D73]"/>YouTube</a>
        <a href="https://www.instagram.com/amit.shingad?evlk=MXZjd3JwMjc3MmZqbw==" target="_blank" rel="noreferrer" className="glass px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 spring-fast active:scale-90"><Instagram className="w-4 h-4 text-[#F472B6]"/>Instagram</a>
        <a href="https://t.me/ai_to_make_master" target="_blank" rel="noreferrer" className="glass px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 spring-fast active:scale-90"><MessageCircle className="w-4 h-4 text-[#38BDF8]"/>Telegram</a>
      </div>
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-4 text-xs font-bold">
        {[['Privacy','/privacy'],['Terms','/terms'],['Developer Agreement','/developer-agreement'],['Content Policy','/content-policy'],['Grievance','/grievance']].map(([l,h])=>
          <a key={h} href={h} className="text-[#2EE59D]">{l}</a>)}
      </p>
      <p className="text-white/30 text-[11px] mt-3">Community App Store · {sb?'Real data · Supabase':'Not configured'} · Badha apps free</p>
    </footer>

    {user&&<nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 glass-strong rounded-full p-1.5 flex gap-0.5 max-w-[96vw]" style={{boxShadow:'0 22px 50px rgba(0,0,0,.65)'}}>
      {nav.map(([v,label,Icon])=>{const active=view===v||(v==='home'&&view==='detail')||(v==='menu'&&(view==='profile'||view==='saved'||view==='admin'||view==='upload'));
        return <button key={v} onClick={()=>go(v)} aria-label={label}
          className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-full font-black text-[10px] spring active:scale-90 ${active?'bg-[#2EE59D] text-black':'text-white/55'}`}
          style={active?{boxShadow:'0 8px 26px rgba(46,229,157,.5)'}:{}}>
          <Icon className="w-5 h-5"/><span className="leading-none">{label}</span></button>})}
    </nav>}
  </div>;
}

function GuestGate({goLogin}:{goLogin:()=>void}){
  return <div className="pt-10 pb-4 text-center rise max-w-sm mx-auto">
    <div className="flex justify-center"><Logo size={96}/></div>
    <h2 className="font-black text-[26px] leading-tight mt-5">Apps jova mate<br/><span className="text-[#2EE59D]">login karo</span> 🔐</h2>
    <p className="text-white/55 text-sm mt-3 leading-relaxed">Community App Store ma developers potana apps publish kare chhe, ane community download, review ane bug report kare chhe. Badhu <b className="text-white">free</b> chhe — fakt login jaruri chhe.</p>
    <div className="grid grid-cols-3 gap-2 mt-6 text-center">
      {[['📱','Apps'],['⬇️','Download'],['⭐','Reviews']].map(([e,l])=>
        <div key={l} className="glass rounded-2xl py-3"><p className="text-xl">{e}</p><p className="text-white/50 text-[11px] font-bold mt-1">{l}</p></div>)}
    </div>
    <button onClick={goLogin} className="mt-7 w-full bg-[#2EE59D] text-black font-black py-4 rounded-full spring-fast active:scale-95 glow text-[16px]">Login Karo — Free</button>
    <p className="text-white/40 text-xs mt-3">Email OTP thi 10 second ma login · Password joie nahi</p>
    <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-4 text-xs font-bold">
      {[['Privacy','/privacy'],['Terms','/terms'],['Content Policy','/content-policy'],['Grievance','/grievance']].map(([l,h])=>
        <a key={h} href={h} className="text-[#2EE59D]">{l}</a>)}
    </p>
  </div>;
}
function MenuRow({icon:Icon,label,sub,onClick,badge}:{icon:any,label:string,sub?:string,onClick:()=>void,badge?:string}){
  return <button onClick={onClick} className="w-full glass rounded-[22px] p-4 flex items-center gap-3 text-left spring-fast active:scale-[.98] rise">
    <span className="w-11 h-11 shrink-0 rounded-2xl bg-[#2EE59D]/15 grid place-items-center"><Icon className="w-5 h-5 text-[#2EE59D]"/></span>
    <span className="flex-1 min-w-0"><span className="font-black block truncate">{label}</span>
      {sub&&<span className="text-white/45 text-xs block truncate">{sub}</span>}</span>
    {badge&&<span className="shrink-0 text-xs font-black bg-[#FF5D73] text-white px-2.5 py-1 rounded-full">{badge}</span>}
    <ChevronRight className="w-5 h-5 text-white/35 shrink-0"/>
  </button>;
}
function MenuView({user,isAdmin,savedCount,pending,go,notify,onLogout}:any){
  const [showHow,setShowHow]=useState(false);
  return <div className="pt-2 rise">
    <h2 className="font-black text-xl">Menu</h2>
    <div className="space-y-2.5 mt-4">
      <MenuRow icon={User} label={user||'Login karo'} sub={user?'Developer Dashboard':'Google / Email OTP'} onClick={()=>go(user?'profile':'login')}/>
      <MenuRow icon={Upload} label="Submit New App" sub="Tamaro app publish karo" onClick={()=>go('upload')}/>
      <MenuRow icon={Bookmark} label="Saved Apps" sub={`${savedCount} saved`} onClick={()=>go('saved')}/>
      {isAdmin&&<MenuRow icon={ShieldCheck} label="Admin Approval" sub="Tame admin chho" badge={pending?String(pending):undefined} onClick={()=>go('admin')}/>}
      {isAdmin&&<MenuRow icon={Settings} label="Super Admin Dashboard" sub="Overview · Users · Alerts · Settings" onClick={()=>{window.location.href='/owner-control-secure'}}/>}
      <MenuRow icon={Download} label="How to Download" sub="APK install karva na 3 step" onClick={()=>setShowHow(s=>!s)}/>
      {showHow&&<div className="glass rounded-[22px] p-5 rise space-y-2 text-sm text-white/75">
        <p><b className="text-[#2EE59D]">1.</b> App kholo ane <b>Download</b> dabavo</p>
        <p><b className="text-[#2EE59D]">2.</b> Phone puchhe to browser mate <b>“Install unknown apps”</b> allow karo</p>
        <p><b className="text-[#2EE59D]">3.</b> Download thayeli APK kholi ne Install karo</p>
      </div>}
      <MenuRow icon={HelpCircle} label="Help & Support" sub="Telegram par message karo" onClick={()=>window.open('https://t.me/ai_to_make_master','_blank')}/>
      <MenuRow icon={Settings} label="Settings" sub="AMOLED dark theme · Mint" onClick={()=>notify('Theme: AMOLED Black + Mint ⚡')}/>
      <MenuRow icon={Info} label="About" sub="Community App Store by AMITKODE" onClick={()=>notify('Phone thi j badhu 📱 Surat, Gujarat')}/>
      {user&&<MenuRow icon={LogOut} label="Logout" onClick={onLogout}/>}
    </div>
  </div>;
}

function AdminView({apps,bugs,isAdmin,user,go,notify,setConfirm,onApprove,onReject}:any){
  const pending=apps.filter((a:AppItem)=>a.status==='pending');
  return <div className="pt-2 rise">
    <h2 className="font-black text-xl flex items-center gap-2"><ShieldCheck className="text-[#2EE59D] shrink-0"/> Admin Approval Queue</h2>
    <p className="text-white/45 text-sm mt-1">{isAdmin?'Navi apps check kari ne approve karo.':'Fakt admin j approve kari shake chhe.'}</p>
    {!user&&sb&&<button onClick={()=>go('login')} className="mt-4 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">Login</button>}
    <div className="space-y-3 mt-5">
      {pending.map((a:AppItem)=><div key={a.id} className="glass rounded-[26px] p-4 rise">
        <div className="flex gap-3"><AppIcon app={a} size={52}/>
          <div className="flex-1 min-w-0"><p className="font-black truncate">{a.name}</p>
            <p className="text-white/45 text-xs truncate">{a.developer} · {a.category} · v{a.version} · {a.size}</p>
            <p className="text-white/65 text-sm mt-1 line-clamp-2">{a.tagline}</p>
            {a.apkUrl&&<a href={a.apkUrl} target="_blank" rel="noreferrer" className="text-[#2EE59D] text-xs font-black">APK check karo ↗</a>}
            <p className="text-white/50 text-xs mt-2 break-words">{a.packageName||'package —'} · code {a.versionCode||'—'} · scan: <b className="text-[#FBBF24]">{a.scanStatus||'scan_unavailable (manual review)'}</b>{a.apkSha256?` · SHA ${a.apkSha256.slice(0,12)}…`:''}</p>
            {a.highRisk&&a.highRisk.length>0&&<p className="text-[#FF8FA0] text-xs font-bold mt-1">High-risk: {a.highRisk.map(highRiskLabel).join(', ')}</p>}
            {a.permissions&&a.permissions.length>0&&<p className="text-white/40 text-xs mt-1 break-words">{a.permissions.map(highRiskLabel).join(' · ')}</p>}</div></div>
        {isAdmin?<div className="flex gap-3 mt-4">
          <button onClick={()=>setConfirm({title:`${a.name} reject karvu?`,sub:'Developer ne fari upload karvu padshe.',label:'Reject',danger:true,fn:()=>onReject(a)})}
            className="flex-1 py-3 rounded-full glass font-bold spring-fast active:scale-95 flex items-center justify-center gap-2"><Trash2 className="w-4 h-4"/>Reject</button>
          <button onClick={()=>onApprove(a)}
            className="flex-1 py-3 rounded-full bg-[#2EE59D] text-black font-black spring-fast active:scale-95 flex items-center justify-center gap-2"><Check className="w-4 h-4"/>Approve</button>
        </div>:<p className="text-white/40 text-xs font-bold mt-4">Approve/reject fakt admin kari shake.</p>}</div>)}
      {pending.length===0&&<div className="text-center py-14"><p className="text-5xl">✅</p><p className="font-black mt-3">Queue khali chhe</p><p className="text-white/45 text-sm">Badhi apps approve thai gayi</p></div>}
    </div>
    <h3 className="font-black mt-8 mb-3">Bug Reports ({bugs.length})</h3>
    <div className="space-y-2">{bugs.map((b:BugReport)=><div key={b.id} className="glass rounded-2xl p-4 flex gap-3">
      <Bug className="w-5 h-5 text-[#FF5D73] shrink-0"/><div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{b.title}</p><p className="text-white/45 text-xs line-clamp-2">{b.detail}</p></div>
      <span className="text-xs font-black text-[#2EE59D] shrink-0">{b.status}</span></div>)}</div>
  </div>;
}

function Detail({app,reviews,bugs,more,saved,onSave,back,openApp,downloading,onDownload,notify,setConfirm,reactionCount,onReact,addReview,addBug,following,onFollow,onReport,helpful,myHelpful,replies,userId,onHelpful,onReply}:any){
  const [stars,setStars]=useState(0); const [text,setText]=useState('');
  const [bugTitle,setBugTitle]=useState(''); const [bugDetail,setBugDetail]=useState(''); const [sev,setSev]=useState('Medium');
  const [tab,setTab]=useState('Reviews');
  const [showReport,setShowReport]=useState(false);
  const [reportCat,setReportCat]=useState('malware');
  const [reportDetail,setReportDetail]=useState('');
  const [replyText,setReplyText]=useState<Record<string,string>>({});
  const share=async()=>{ const url=window.location.origin+'/?app='+app.id; const data={title:app.name,text:`${app.name} — ${app.tagline}`,url};
    try{ if(navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(url); notify('Link copy thai gayo 🔗'); } }catch{} };
  const dist=[5,4,3,2,1].map(s=>({s,n:reviews.filter((r:Review)=>r.stars===s).length}));
  return <div className="pt-2 rise">
    <div className="flex items-center gap-2">
      <button aria-label="back" onClick={back} className="glass w-10 h-10 rounded-full grid place-items-center spring-fast active:scale-90 shrink-0"><ChevronLeft/></button>
      <span className="flex-1"/>
      <button aria-label="share" onClick={share} className="glass w-10 h-10 rounded-full grid place-items-center spring-fast active:scale-90 shrink-0"><Share2 className="w-5 h-5"/></button>
      <button aria-label="save" onClick={onSave} className="glass w-10 h-10 rounded-full grid place-items-center spring-fast active:scale-90 shrink-0">
        <Bookmark className={`w-5 h-5 ${saved?'text-[#2EE59D]':'text-white/60'}`} fill={saved?'#2EE59D':'none'}/></button>
    </div>
    <div className="flex gap-4 mt-4">
      <div className="floaty shrink-0"><AppIcon app={app} size={96}/></div>
      <div className="min-w-0 flex-1">
        <h2 className="font-black text-2xl leading-tight break-words">{app.name}</h2>
        <p className="text-[#2EE59D] font-bold text-sm flex items-center gap-1 truncate">{app.developer}
          {app.developer==='AMITKODE'&&<><BadgeCheck className="w-4 h-4 shrink-0"/><span className="text-white/45 font-semibold">Verified Developer</span></>}</p>
        <p className="text-white/55 text-sm mt-1 line-clamp-2">{app.tagline}</p>
        <div className="flex gap-2 mt-2 flex-wrap">{app.tags.map((t:string)=><span key={t} className="glass px-2.5 py-1 rounded-full text-[11px] font-bold">{t}</span>)}</div>
      </div>
    </div>
    <div className="grid grid-cols-4 gap-2 mt-5 text-center">
      {[[app.rating||'New','Rating'],[app.downloads,'Downloads'],[app.size||'—','Size'],['v'+app.version,'Version']].map(([v,l])=>
        <div key={l as string} className="glass rounded-2xl py-3 px-1 min-w-0"><p className="font-black truncate">{v}</p><p className="text-white/40 text-[11px] font-bold truncate">{l}</p></div>)}
    </div>
    <div className="flex gap-3 mt-5">
      <button onClick={onDownload} className="flex-1 min-w-0 bg-[#2EE59D] text-black font-black py-4 rounded-full flex items-center justify-center gap-2 spring-fast active:scale-95 glow">
        <Download className="w-5 h-5 shrink-0"/>Download APK</button>
      <MagneticSave saved={saved} onToggle={onSave}/>
    </div>
    {app.ownerId&&app.ownerId!==userId&&<button onClick={onFollow}
      className={`mt-3 w-full py-3 rounded-full font-black flex items-center justify-center gap-2 spring-fast active:scale-95 ${following?'glass text-[#2EE59D]':'bg-white/10'}`}>
      {following?<><UserCheck className="w-5 h-5"/>Following {app.developer}</>:<><UserPlus className="w-5 h-5"/>Follow {app.developer}</>}</button>}
    {downloading?.id===app.id&&<div className="mt-4"><LiveDownload app={app} onDone={()=>notify(`${app.name} ready ✓`)}/></div>}

    <div className="flex gap-2 mt-6 overflow-x-auto no-scrollbar pb-1">
      {(app.screenshotUrls&&app.screenshotUrls.length?app.screenshotUrls:app.screenshots).map((s:string,i:number)=>
        app.screenshotUrls&&app.screenshotUrls.length
        ? <img key={s} src={s} alt="screenshot" className="shrink-0 w-36 h-56 object-cover rounded-[24px] rise" style={{animationDelay:i*90+'ms'}}/>
        : <div key={s} className="shrink-0 w-36 h-56 rounded-[24px] grid place-items-center text-center p-3 rise"
            style={{background:`linear-gradient(160deg,${app.color}30,#0a0a0a)`,border:`1px solid ${app.color}44`,animationDelay:i*90+'ms'}}>
            <div><p className="text-4xl">{app.icon}</p><p className="font-black text-sm mt-2">{s}</p></div></div>)}
    </div>
    <h3 className="font-black mt-6">About</h3>
    <p className="text-white/70 leading-relaxed mt-1">{app.description}</p>
    <h3 className="font-black mt-5">What&apos;s New</h3>
    <p className="text-white/60 text-sm mt-1">Version {app.version} · Updated {app.updated||'—'}</p>{app.changelog&&<p className="text-white/70 text-sm mt-2 whitespace-pre-line glass rounded-2xl p-4">{app.changelog}</p>}
    <h3 className="font-black mt-5 mb-2">App Info</h3>
    <div className="glass rounded-[22px] divide-y divide-white/5">
      {[['Version',app.version+(app.versionCode?` (${app.versionCode})`:'')],['Size',app.size||'—'],['Category',app.category],['Updated',app.updated||'—'],['Downloads',app.downloads],['Package',app.packageName||'—'],['Developer',app.developer],['Android',app.minSdk?`Android ${app.minSdk>=29?'10':app.minSdk>=26?'8':app.minSdk>=24?'7':app.minSdk>=21?'5':'4'}+ (API ${app.minSdk})`:'—'],['Safety check',app.scanStatus==='clean_review_required'?'Scan thayu: koi threat nahi malyo':app.scanStatus?'Manual review thayu chhe (auto-scan nathi)':'Manual review'],['SHA-256',app.apkSha256?app.apkSha256.slice(0,16)+'…':'—']].map(([k,v])=>
        <div key={k} className="flex gap-3 px-4 py-3 text-sm"><span className="text-white/45 font-bold w-24 shrink-0">{k}</span><span className="font-semibold min-w-0 break-words">{v}</span></div>)}
    </div>

{app.permissions&&app.permissions.length>0&&<><h3 className="font-black mt-5 mb-2">Permissions</h3>
    <div className="flex flex-wrap gap-2">{app.permissions.map((x:string)=><span key={x} className={`text-xs font-bold px-3 py-1.5 rounded-full ${app.highRisk?.includes(x)?'bg-[#FF5D73]/20 text-[#FF8FA0]':'glass text-white/70'}`}>{highRiskLabel(x)}</span>)}</div></>}
    <div className="mt-7 text-center">
      <p className="font-black mb-3">Reaction aapo {reactionCount>0&&<span className="text-[#2EE59D]">· {reactionCount}</span>}</p>
      <ReactionDock onReact={(e:string)=>{onReact(e);notify(`${e} reaction moklai`)}}/>
    </div>

    <div className="mt-8"><LiquidTabs items={['Reviews','Bug Report']} active={tab} setActive={setTab}/></div>
    {tab==='Reviews'?<div className="mt-5 rise">
      <div className="glass rounded-[26px] p-5">
        <div className="flex items-center gap-5 flex-wrap">
          <div className="text-center"><p className="font-black text-4xl">{app.rating||'0.0'}</p><p className="text-white/45 text-xs font-bold">{reviews.length} reviews</p></div>
          <div className="flex-1 min-w-[160px] space-y-1.5">{dist.map(({s,n})=><div key={s} className="flex items-center gap-2 text-xs font-bold">
            <span className="w-3">{s}</span><span className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
              <span className="block h-full bg-[#FFC24D] rounded-full spring" style={{width:(reviews.length?n/reviews.length*100:0)+'%'}}/></span>
            <span className="text-white/40 w-6 text-right">{n}</span></div>)}</div>
        </div>
        <p className="font-black mt-5 mb-2">Rate this app</p>
        <LiquidRating value={stars} onRate={setStars}/>
        <div className="flex gap-2 mt-4">
          <input value={text} onChange={e=>setText(e.target.value)} placeholder="Review lakho…"
            className="flex-1 glass rounded-full px-4 py-3 font-semibold placeholder:text-white/35 min-w-0"/>
          <button aria-label="send review" disabled={!stars||!text.trim()} onClick={()=>{addReview(stars,text.trim());setText('');setStars(0)}}
            className="w-12 h-12 rounded-full bg-[#2EE59D] text-black grid place-items-center spring-fast active:scale-90 disabled:opacity-30 shrink-0"><Send className="w-5 h-5"/></button>
        </div></div>
      <div className="space-y-3 mt-4">{reviews.map((r:Review,i:number)=><div key={r.id} className="glass rounded-[24px] p-4 rise" style={{animationDelay:i*60+'ms'}}>
        <div className="flex items-center gap-3"><span className="w-9 h-9 shrink-0 rounded-full bg-white/10 grid place-items-center font-black">{r.user[0]}</span>
          <span className="font-bold flex-1 min-w-0 truncate">{r.user}</span><span className="text-white/35 text-xs shrink-0">{r.date}</span></div>
        <p className="text-[#FFC24D] mt-2">{'★'.repeat(r.stars)}<span className="text-white/20">{'★'.repeat(5-r.stars)}</span></p>
        <p className="text-white/70 text-sm mt-1 break-words">{r.text}</p>
        <button onClick={()=>onHelpful(r.id)} className={`mt-3 flex items-center gap-1.5 text-xs font-black px-3 py-1.5 rounded-full spring-fast active:scale-90 ${myHelpful?.includes(r.id)?'bg-[#2EE59D] text-black':'glass text-white/60'}`}>
          <ThumbsUp className="w-3.5 h-3.5"/>Helpful{helpful?.[r.id]?` (${helpful[r.id]})`:''}</button>
        {(replies||[]).filter((x:any)=>x.review_id===r.id).map((x:any)=>
          <div key={x.id} className="mt-3 ml-4 bg-[#2EE59D]/10 border border-[#2EE59D]/25 rounded-2xl p-3">
            <p className="text-[#2EE59D] text-xs font-black">Developer reply</p>
            <p className="text-white/75 text-sm mt-0.5 break-words">{x.text}</p></div>)}
        {app.ownerId&&app.ownerId===userId&&<div className="flex gap-2 mt-3">
          <input value={replyText[r.id]||''} onChange={e=>setReplyText(t=>({...t,[r.id]:e.target.value}))} placeholder="Developer tarike reply aapo…"
            className="flex-1 glass rounded-full px-4 py-2.5 text-sm font-semibold placeholder:text-white/35 min-w-0"/>
          <button aria-label="send reply" disabled={!(replyText[r.id]||'').trim()}
            onClick={()=>{onReply(r.id,replyText[r.id].trim());setReplyText(t=>({...t,[r.id]:''}))}}
            className="w-10 h-10 rounded-full bg-[#2EE59D] text-black grid place-items-center shrink-0 spring-fast active:scale-90 disabled:opacity-30"><Send className="w-4 h-4"/></button>
        </div>}
        </div>)}
        {reviews.length===0&&<p className="text-white/40 text-sm">Pehlo review tame aapo!</p>}</div>
    </div>:<div className="mt-5 rise">
      <div className="glass rounded-[26px] p-5 space-y-3">
        <p className="font-black flex items-center gap-2"><Bug className="text-[#FF5D73] shrink-0"/> Bug report karo</p>
        <input value={bugTitle} onChange={e=>setBugTitle(e.target.value)} placeholder="Bug nu title" className="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35"/>
        <textarea value={bugDetail} onChange={e=>setBugDetail(e.target.value)} placeholder="Shu thayu? Kyare thayu?" rows={3} className="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35"/>
        <LiquidTabs items={['Low','Medium','High']} active={sev} setActive={setSev}/>
        <button disabled={!bugTitle.trim()} onClick={()=>setConfirm({title:'Bug report mokalvu?',sub:`${bugTitle} · ${sev} severity`,label:'Moklo',fn:()=>{addBug(bugTitle.trim(),bugDetail.trim(),sev);setBugTitle('');setBugDetail('')}})}
          className="w-full bg-[#FF5D73] text-white font-black py-4 rounded-full spring-fast active:scale-95 disabled:opacity-30">Report Moklo</button>
      </div>
      <div className="space-y-2 mt-4">{bugs.map((b:BugReport)=><div key={b.id} className="glass rounded-2xl p-4 flex gap-3">
        <Bug className="w-5 h-5 text-[#FF5D73] shrink-0"/><div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{b.title}</p><p className="text-white/45 text-xs line-clamp-2">{b.detail}</p></div>
        <span className="text-xs font-black text-[#2EE59D] shrink-0">{b.status}</span></div>)}</div>
    </div>}
    {app.ownerId!==userId&&<div className="mt-8">
      {!showReport?<button onClick={()=>setShowReport(true)} className="w-full glass py-3.5 rounded-full font-black text-[#FF8FA0] flex items-center justify-center gap-2 spring-fast active:scale-95"><Flag className="w-5 h-5"/>Report this app</button>
      :<div className="glass rounded-[26px] p-5 space-y-3 rise">
        <p className="font-black flex items-center gap-2"><Flag className="text-[#FF5D73] shrink-0"/> Report — shu problem chhe?</p>
        <div className="flex flex-wrap gap-2">{[['malware','Malware / Virus'],['fake','Fake / Copy'],['copyright','Copyright'],['broken','Broken / Kaam nathi kartu'],['inappropriate','Inappropriate'],['other','Biju']].map(([v,l])=>
          <button key={v} onClick={()=>setReportCat(v)} className={`px-3.5 py-2 rounded-full text-sm font-bold spring-fast active:scale-90 ${reportCat===v?'bg-[#FF5D73] text-white':'glass text-white/65'}`}>{l}</button>)}</div>
        <textarea value={reportDetail} onChange={e=>setReportDetail(e.target.value)} rows={3} placeholder="Detail lakho (optional) — shu joyu?"
          className="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35"/>
        <div className="flex gap-3">
          <button onClick={()=>setShowReport(false)} className="flex-1 py-3.5 rounded-full glass font-bold spring-fast active:scale-95">Cancel</button>
          <button onClick={async()=>{ if(await onReport(reportCat,reportDetail.trim())){setShowReport(false);setReportDetail('');} }}
            className="flex-1 py-3.5 rounded-full bg-[#FF5D73] text-white font-black spring-fast active:scale-95">Report Moklo</button>
        </div>
        <p className="text-white/40 text-xs">Admin check karshe. 3+ malware reports par tarat alert jashe. <a href="/content-policy" className="text-[#2EE59D] font-bold">Content Policy</a></p>
      </div>}
    </div>}
    {more.length>0&&<><h3 className="font-black mt-8 mb-3">More by {app.developer}</h3>
      <div className="space-y-2.5">{more.map((a:AppItem)=><AppRow key={a.id} app={a} onOpen={()=>openApp(a)}/>)}</div></>}
  </div>;
}

function UploadForm({user,userId,goLogin,notify,onDone}:any){
  const [f,setF]=useState({name:'',tagline:'',description:'',category:'Tools',icon:'📱',apkUrl:'',version:'1.0',size:'',packageName:'',developer:''});
  const [apkFile,setApkFile]=useState<File|null>(null);
  const [iconFile,setIconFile]=useState<File|null>(null);
  const [shotFiles,setShotFiles]=useState<File[]>([]);
  const [progress,setProgress]=useState(-1); const [busy,setBusy]=useState(false);
  const [apkInfo,setApkInfo]=useState<ApkReport|null>(null); const [apkErr,setApkErr]=useState('');
  const [riskWhy,setRiskWhy]=useState('');
  const [changelog,setChangelog]=useState('');
  const [agree,setAgree]=useState(false);
  const pickApk=async(file:File|null)=>{ setApkFile(file); setApkInfo(null); setApkErr('');
    if(!file) return;
    try{ const r=await inspectApk(file);
      if(r.debuggable){ setApkErr('Aa debug build chhe — signed release APK aapo'); return; }
      setApkInfo(r);
      setF(x=>({...x,packageName:r.packageName,version:r.versionName,size:(r.sizeBytes/1048576).toFixed(1)+' MB'}));
    }catch(e:any){ setApkErr(e?.message||'APK check fail'); } };
  const set=(k:string,v:string)=>setF(x=>({...x,[k]:v}));
  const uploadTo=async(bucket:string,file:File)=>{
    const path=`${userId}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g,'_')}`;
    const {error}=await sb!.storage.from(bucket).upload(path,file,{upsert:false});
    if(error) throw error;
    return {path, publicUrl:sb!.storage.from(bucket).getPublicUrl(path).data.publicUrl};
  };
  const submit=async()=>{
    if(!agree){notify('Developer Agreement manjoor karo pela');return}
    if(!f.name.trim()||!f.tagline.trim()){notify('Naam ane tagline jaruri chhe');return}
    if(sb&&!apkFile&&!f.apkUrl.trim()){notify('APK file ke download link aapo');return}
    if(apkFile&&apkFile.size>50*1048576){notify('APK 50 MB thi moto chhe (free limit)');return}
    if(apkFile&&!/\.apk$/i.test(apkFile.name)){notify('Fakt .apk file j chalshe');return}
    if(apkFile&&!apkInfo){notify(apkErr||'APK check haji puru nathi thayu');return}
    if(apkInfo&&apkInfo.highRisk.length&&riskWhy.trim().length<10){notify('High-risk permission mate karan lakho');return}
    const badImg=[iconFile,...shotFiles].filter(Boolean).find((x:any)=>!/\.(png|jpe?g|webp)$/i.test(x.name)||x.size>5*1048576);
    if(badImg){notify('Icon/screenshot fakt PNG/JPG/WebP, 5 MB sudhi');return}
    if(f.apkUrl.trim()&&!/^https:\/\//i.test(f.apkUrl.trim())){notify('Download link https:// thi sharu thavo joie');return}
    setBusy(true); setProgress(8);
    try{
      if(sb&&userId){
        let apkUrl=f.apkUrl.trim(), apkPath='', apkBucket='apks', iconUrl='', shotUrls:string[]=[];
        if(apkFile){ try{ const up=await uploadTo('quarantine',apkFile); apkPath=up.path; apkBucket='quarantine'; }
          catch{ const up=await uploadTo('apks',apkFile); apkPath=up.path; apkBucket='apks'; }
          apkUrl=''; setProgress(45); }
        if(iconFile){ iconUrl=(await uploadTo('icons',iconFile)).publicUrl; setProgress(65); }
        for(const s of shotFiles.slice(0,6)) shotUrls.push((await uploadTo('screenshots',s)).publicUrl);
        setProgress(82);
        const size=f.size||(apkFile?(apkFile.size/1048576).toFixed(1)+' MB':'Web');
        const base={owner_id:userId,name:f.name.trim(),developer:f.developer.trim()||user||'Developer',
          category:f.category,tagline:f.tagline.trim(),description:f.description.trim()||f.tagline.trim(),
          icon:f.icon||'📱',icon_url:iconUrl,color:'#2EE59D',version:f.version||'1.0',size,
          package_name:f.packageName.trim(),apk_url:apkUrl,apk_path:apkPath,tags:[f.category],status:'pending',
          screenshots:['Preview'],screenshot_urls:shotUrls};
        const meta=apkInfo?{version_code:apkInfo.versionCode,min_sdk:apkInfo.minSdk,target_sdk:apkInfo.targetSdk,
          permissions:apkInfo.permissions,high_risk:apkInfo.highRisk,risk_explanation:riskWhy.trim(),
          apk_sha256:apkInfo.sha256,cert_sha256:apkInfo.certSha256,apk_size_bytes:apkInfo.sizeBytes,
          apk_bucket:apkBucket,scan_status:'scan_unavailable',changelog:changelog.trim()}:{apk_bucket:apkBucket,scan_status:'scan_unavailable',changelog:changelog.trim()};
        try{ await sb.from('profiles').update({developer_agreement_at:new Date().toISOString()}).eq('id',userId); }catch{}
        let {error}=await sb.from('apps').insert({...base,...meta});
        if(error&&/column|schema cache/i.test(error.message)){
          // Phase 2 SQL haji live nathi — juni rite pending ma moklo, admin ne khabar
const retry=await sb.from('apps').insert(base);
          if(retry.error) throw retry.error;
          notify('Submit thayu — safety setup haji pending chhe, admin manual check karshe');
        } else if(error) throw error;
        setProgress(100); onDone();
      }else{ notify('Pehla login karo'); goLogin(); }
    }catch(e:any){ notify('Upload fail: '+(e?.message||'unknown')); setProgress(-1); }
    setBusy(false);
  };
  if(!user) return <div className="text-center pt-16 rise"><p className="text-6xl">🚀</p>
    <h2 className="font-black text-xl mt-4">App publish karva login karo</h2>
    <p className="text-white/45 text-sm mt-1">Developer profile pachhi app submit thashe, review pachhi live.</p>
    <button onClick={goLogin} className="mt-5 bg-[#2EE59D] text-black font-black px-7 py-3.5 rounded-full spring-fast active:scale-95">Login</button></div>;
  const input="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35 min-w-0";
  const fileBtn="glass rounded-2xl px-4 py-3.5 font-bold text-sm flex items-center gap-2 cursor-pointer spring-fast active:scale-[.98] min-w-0";
  return <div className="pt-2 rise max-w-lg mx-auto">
    <h2 className="font-black text-xl">Submit New App 🚀</h2>
    <p className="text-white/45 text-sm mt-1">Manual review pachhi publish thashe, Play Store ni jem — mota bhaage 24 kalaak ma.</p>
    <a href="/apk-publisher" className="mt-4 glass rounded-[22px] p-4 flex items-center gap-3 spring-fast active:scale-[.98]">
      <span className="w-11 h-11 rounded-2xl bg-[#2EE59D] grid place-items-center shrink-0 font-black text-black text-lg">⬆</span>
      <span className="min-w-0"><span className="block font-black text-sm">APK → GitHub Publisher</span>
      <span className="block text-white/45 text-xs">APK nakho, GitHub direct link automatic, store ma pending. Verified Developer mate.</span></span>
    </a>
    <div className="space-y-3 mt-5">
      <input value={f.developer} onChange={e=>set('developer',e.target.value)} placeholder={`Developer naam (${user})`} className={input}/>
      <div className="flex gap-3">
        <input value={f.icon} onChange={e=>set('icon',e.target.value)} maxLength={2} aria-label="icon emoji" className="w-[72px] shrink-0 glass rounded-2xl text-center text-3xl py-2"/>
        <input value={f.name} onChange={e=>set('name',e.target.value)} placeholder="App nu naam *" className={input}/>
      </div>
      <input value={f.tagline} onChange={e=>set('tagline',e.target.value)} placeholder="Ek line ma tagline *" className={input}/>
      <textarea value={f.description} onChange={e=>set('description',e.target.value)} placeholder="Full description" rows={4} className={input}/>
      <LiquidTabs items={CATEGORIES.slice(1)} active={f.category} setActive={s=>set('category',s)}/>
      <div className="flex gap-3">
        <input value={f.version} onChange={e=>set('version',e.target.value)} placeholder="Version" className={input}/>
        <input value={f.size} onChange={e=>set('size',e.target.value)} placeholder="Size (auto)" className={input}/>
      </div>
      <input value={f.packageName} onChange={e=>set('packageName',e.target.value)} placeholder="Package name (com.example.app)" className={input}/>
      <label className={fileBtn}><Upload className="w-5 h-5 text-[#2EE59D] shrink-0"/>
        <span className="truncate">{apkFile?apkFile.name:'APK file pasand karo'}</span>
        <input type="file" accept=".apk,application/vnd.android.package-archive" className="hidden" onChange={e=>pickApk(e.target.files?.[0]||null)}/></label>
{apkErr&&<p className="text-[#FF8FA0] text-sm font-bold glass rounded-2xl px-4 py-3">⚠ {apkErr}</p>}
      {apkInfo&&<div className="glass rounded-[22px] p-4 text-sm space-y-1">
        <p className="font-black text-[#2EE59D]">✓ APK check thayu</p>
        <p className="text-white/65 break-words">{apkInfo.packageName} · v{apkInfo.versionName} ({apkInfo.versionCode}) · Android API {apkInfo.minSdk}+</p>
        <p className="text-white/45 text-xs break-all">SHA-256 {apkInfo.sha256.slice(0,24)}… · Signature {apkInfo.signatureV2?'v2 ✓':'v1'}</p>
        <p className="text-white/55 text-xs">{apkInfo.permissions.length} permissions{apkInfo.highRisk.length?` · high-risk: ${apkInfo.highRisk.map(highRiskLabel).join(', ')}`:''}</p>
        <p className="text-[#FBBF24] text-xs font-bold">Auto malware-scan nathi — admin manual review karshe.</p>
      </div>}
      {apkInfo&&apkInfo.highRisk.length>0&&<textarea value={riskWhy} onChange={e=>setRiskWhy(e.target.value)} rows={2}
        placeholder="High-risk permission kem joie chhe? (jaruri)" className={input}/>}
      <div className="flex gap-3">
        <label className={fileBtn+' flex-1'}><Sparkles className="w-5 h-5 text-[#2EE59D] shrink-0"/>
          {iconFile?<img src={URL.createObjectURL(iconFile)} alt="icon preview" className="w-10 h-10 rounded-xl object-cover shrink-0"/>:<span className="w-10 h-10 rounded-xl grid place-items-center font-black text-black shrink-0" style={{background:'linear-gradient(145deg,#2EE59D,#0B8F63)'}}>{(f.name||'A').charAt(0).toUpperCase()}</span>}<span className="truncate">{iconFile?iconFile.name:'Icon image (na hoy to letter logo banse)'}</span>
          <input type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" className="hidden" onChange={e=>setIconFile(e.target.files?.[0]||null)}/></label>
        <label className={fileBtn+' flex-1'}><LayoutGrid className="w-5 h-5 text-[#2EE59D] shrink-0"/>
          <span className="truncate">{shotFiles.length?`${shotFiles.length} screenshots`:'Screenshots'}</span>
          <input type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" multiple className="hidden" onChange={e=>setShotFiles(Array.from(e.target.files||[]))}/></label>
      </div>
      <input value={f.apkUrl} onChange={e=>set('apkUrl',e.target.value)} placeholder="Ke APK / download link (https://…)" className={input}/>
      {progress>=0&&<div className="glass rounded-[24px] p-4 rise">
        <div className="flex justify-between font-black text-sm"><span>{progress>=100?'Upload thai gayu ✓':'Uploading…'}</span><span className="text-[#2EE59D]">{Math.min(100,Math.floor(progress))}%</span></div>
        <div className="h-3 rounded-full bg-white/10 mt-3 overflow-hidden"><div className="h-full rounded-full spring" style={{width:Math.min(100,progress)+'%',background:'linear-gradient(90deg,#1DB87A,#2EE59D,#7CFFC4)',boxShadow:'0 0 16px rgba(46,229,157,.8)'}}/></div>
      </div>}
      <textarea value={changelog} onChange={e=>setChangelog(e.target.value)} rows={2} placeholder="What's New / Changelog (aa version ma shu navu?)"
        className={input}/>
      <label className="glass rounded-2xl px-4 py-3.5 flex items-start gap-3 cursor-pointer spring-fast active:scale-[.99]">
        <input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} className="w-5 h-5 mt-0.5 shrink-0 accent-[#2EE59D]"/>
        <span className="text-sm text-white/75">Hu <a href="/developer-agreement" target="_blank" rel="noreferrer" className="text-[#2EE59D] font-black">Developer Agreement</a> ane <a href="/content-policy" target="_blank" rel="noreferrer" className="text-[#2EE59D] font-black">Content Policy</a> manjoor karu chhu. App maro chhe, malware/fake nathi.</span>
      </label>
      <button onClick={submit} disabled={busy||!agree}
        className="w-full bg-[#2EE59D] text-black font-black py-4 rounded-full spring-fast active:scale-95 glow disabled:opacity-40 flex items-center justify-center gap-2">
        <Upload className="w-5 h-5"/>Approval Mate Moklo</button>
      <p className="text-white/35 text-xs text-center">Free chhe · APK Supabase Storage ma save thashe</p>
    </div>
  </div>;
}
