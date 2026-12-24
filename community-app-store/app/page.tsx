'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Home, Compass, Upload, User, ShieldCheck, Star, Download, Bookmark, Bug, X, Check, ChevronLeft, Send, Heart, Flame, ThumbsUp, Sparkles, Youtube, Instagram, MessageCircle, ScanFace, Bell, Trash2, BadgeCheck, Zap, Grid3X3 } from 'lucide-react';
import { SEED_APPS, SEED_REVIEWS, SEED_BUGS, CATEGORIES, AppItem, Review, BugReport } from '../lib/data';

type View = 'home'|'explore'|'upload'|'profile'|'admin'|'detail'|'login';
const store = {
  get<T>(k:string, d:T):T { try{ const v=localStorage.getItem('cas-'+k); return v?JSON.parse(v):d }catch{ return d } },
  set(k:string,v:any){ try{localStorage.setItem('cas-'+k,JSON.stringify(v))}catch{} }
};

/* ---------- 1. Liquid Tabs ---------- */
function LiquidTabs({items,active,setActive}:{items:string[],active:string,setActive:(s:string)=>void}){
  const refs=useRef<Record<string,HTMLButtonElement|null>>({});
  const [pill,setPill]=useState({left:0,width:0});
  useEffect(()=>{ const el=refs.current[active]; if(el) setPill({left:el.offsetLeft,width:el.offsetWidth}); },[active,items]);
  return <div className="relative flex gap-1 p-1.5 rounded-full glass overflow-x-auto no-scrollbar">
    <div className="absolute top-1.5 bottom-1.5 rounded-full bg-[#2EE59D] spring" style={{left:pill.left,width:pill.width,boxShadow:'0 6px 24px rgba(46,229,157,.45)'}}/>
    {items.map(c=><button key={c} ref={e=>{refs.current[c]=e}} onClick={()=>setActive(c)}
      className={`relative z-10 px-4 py-2 rounded-full text-[13px] font-bold whitespace-nowrap spring-fast active:scale-90 ${active===c?'text-black':'text-white/60'}`}>{c}</button>)}
  </div>;
}

/* ---------- 5. Liquid Rating ---------- */
function LiquidRating({value,onRate}:{value:number,onRate?:(n:number)=>void}){
  const [hover,setHover]=useState(0);
  const shown=hover||value;
  return <div className="flex items-center gap-1" onMouseLeave={()=>setHover(0)}>
    {[1,2,3,4,5].map(n=><button key={n} disabled={!onRate}
      onMouseEnter={()=>setHover(n)} onClick={()=>onRate?.(n)}
      className="relative w-9 h-9 spring-fast active:scale-75" style={{transform:shown>=n?'scale(1.12) translateY(-2px)':'scale(1)'}}>
      <Star className="w-9 h-9 text-white/20" fill="currentColor"/>
      <span className="absolute inset-0 overflow-hidden spring" style={{height:shown>=n?'100%':'0%',transformOrigin:'bottom'}}>
        <Star className="w-9 h-9 text-[#FFC24D]" fill="#FFC24D" style={{filter:'drop-shadow(0 0 8px rgba(255,194,77,.7))'}}/>
      </span></button>)}
    <span className="ml-2 font-black text-lg">{shown?shown.toFixed(1):'0.0'}</span>
  </div>;
}

/* ---------- 8. Magnetic Save ---------- */
function MagneticSave({saved,onToggle}:{saved:boolean,onToggle:()=>void}){
  const ref=useRef<HTMLButtonElement>(null); const [t,setT]=useState('translate(0,0) scale(1)');
  return <button ref={ref} onClick={onToggle}
    onMouseMove={e=>{const r=ref.current!.getBoundingClientRect();const x=(e.clientX-r.left-r.width/2)*.35,y=(e.clientY-r.top-r.height/2)*.35;setT(`translate(${x}px,${y}px) scale(1.08)`)}}
    onMouseLeave={()=>setT('translate(0,0) scale(1)')}
    className={`spring-fast flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm ${saved?'bg-[#2EE59D] text-black':'glass text-white'}`}
    style={{transform:t}}>
    <Bookmark className={`w-4 h-4 spring-fast ${saved?'scale-125':''}`} fill={saved?'currentColor':'none'}/>{saved?'Saved':'Save'}
  </button>;
}

/* ---------- 3. Reaction Dock ---------- */
const REACTIONS=[{e:'❤️',c:'#FF4560',label:'Love'},{e:'🔥',c:'#FF8A2B',label:'Fire'},{e:'⭐',c:'#FFD13B',label:'Star'},{e:'👍',c:'#3B9EFF',label:'Like'},{e:'🚀',c:'#A86EFF',label:'Rocket'}];
function ReactionDock({onReact}:{onReact:(e:string)=>void}){
  const [hover,setHover]=useState(-1); const [drops,setDrops]=useState<{id:number,e:string,x:number}[]>([]);
  return <div className="relative">
    {drops.map(d=><span key={d.id} className="absolute -top-8 text-2xl drop-in pointer-events-none" style={{left:d.x}}>{d.e}</span>)}
    <div className="flex items-end gap-2 p-2 rounded-[28px] glass w-fit mx-auto" onMouseLeave={()=>setHover(-1)}>
      {REACTIONS.map((r,i)=>{const dist=hover<0?9:Math.abs(i-hover);const s=dist===0?1.55:dist===1?1.25:1;
        return <button key={r.e} onMouseEnter={()=>setHover(i)}
          onClick={e=>{onReact(r.e);const id=Date.now()+i;setDrops(d=>[...d,{id,e:r.e,x:30+i*52}]);setTimeout(()=>setDrops(d=>d.filter(x=>x.id!==id)),900)}}
          className="w-11 h-11 rounded-full grid place-items-center text-[22px] spring-fast active:scale-90"
          style={{transform:`scale(${s}) translateY(${dist===0?-8:dist===1?-3:0}px)`,background:hover===i?r.c+'33':'rgba(255,255,255,.06)',boxShadow:hover===i?`0 10px 28px ${r.c}66`:'none'}}>{r.e}</button>})}
    </div></div>;
}

/* ---------- 7. Live Download ---------- */
function LiveDownload({app,onDone}:{app:AppItem,onDone:()=>void}){
  const [p,setP]=useState(0);
  useEffect(()=>{ if(p>=100){const t=setTimeout(onDone,700);return ()=>clearTimeout(t)}
    const t=setTimeout(()=>setP(v=>Math.min(100,v+Math.random()*14+4)),160); return ()=>clearTimeout(t)},[p]);
  const done=p>=100;
  return <div className="glass rounded-[28px] p-5 rise">
    <div className="flex items-center gap-4">
      <div className="w-14 h-14 rounded-2xl grid place-items-center text-3xl spring" style={{background:app.color+'26',transform:done?'scale(1.1) rotate(-4deg)':'scale(1)'}}>{app.icon}</div>
      <div className="flex-1 min-w-0">
        <p className="font-black truncate">{app.name}</p>
        <p className="text-white/50 text-xs">{done?`Saved · ${app.size} · v${app.version}`:`Downloading… ${app.size}`}</p>
      </div>
      <span className={`font-black text-xl spring ${done?'text-[#2EE59D] scale-110':''}`}>{done?<Check className="w-7 h-7"/>:`${Math.floor(p)}%`}</span>
    </div>
    <div className="mt-4 h-3.5 rounded-full bg-white/10 overflow-hidden">
      <div className="h-full rounded-full spring" style={{width:p+'%',background:'linear-gradient(90deg,#1DB87A,#2EE59D,#7CFFC4)',boxShadow:'0 0 18px rgba(46,229,157,.8)'}}/>
    </div>
    {done&&app.apkUrl&&<a href={app.apkUrl} target="_blank" className="mt-4 flex items-center justify-center gap-2 bg-[#2EE59D] text-black font-black py-3.5 rounded-full spring-fast active:scale-95 pop"><Download className="w-5 h-5"/> Open / Install</a>}
  </div>;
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
          style={{transform:split?'translateX(0)':'translateX(-52%)',opacity:split?1:0,boxShadow:split?'0 12px 32px rgba(46,229,157,.35)':'none'}}>{confirmLabel}</button>
      </div></div></div>;
}

/* ---------- 9. Dynamic Island notification ---------- */
function DynamicIsland({msg}:{msg:string|null}){
  if(!msg) return null;
  return <div className="fixed top-3 left-1/2 z-[60] island-in">
    <div className="flex items-center gap-3 bg-black border border-white/15 rounded-full pl-3 pr-5 py-2.5 shadow-2xl" style={{boxShadow:'0 18px 44px rgba(0,0,0,.7),0 0 0 1px rgba(46,229,157,.25)'}}>
      <span className="w-8 h-8 rounded-full bg-[#2EE59D] grid place-items-center pop"><Bell className="w-4 h-4 text-black"/></span>
      <span className="font-bold text-sm whitespace-nowrap">{msg}</span>
      <span className="flex gap-1">{[0,1,2].map(i=><span key={i} className="w-1 rounded-full bg-[#2EE59D] floaty" style={{height:8+i*4,animationDelay:i*.15+'s'}}/>)}</span>
    </div></div>;
}

/* ---------- 2. OTP Fusion + 4. Face ID ---------- */
function LoginScreen({onLogin,notify}:{onLogin:(name:string)=>void,notify:(m:string)=>void}){
  const [mode,setMode]=useState<'face'|'otp'>('face');
  const [scan,setScan]=useState<'idle'|'scanning'|'done'>('idle');
  const [otp,setOtp]=useState<string[]>(['','','','']);
  const [fused,setFused]=useState(false);
  const startScan=()=>{setScan('scanning');setTimeout(()=>{setScan('done');setTimeout(()=>onLogin('Amit'),650)},1600)};
  const setDigit=(i:number,v:string)=>{const d=v.replace(/\D/g,'').slice(-1);const next=[...otp];next[i]=d;setOtp(next);
    if(d&&i<3)document.getElementById('otp-'+(i+1))?.focus();
    if(next.every(x=>x)){setFused(true);setTimeout(()=>onLogin('Amit'),900)}};
  return <div className="max-w-sm mx-auto pt-10 rise">
    <div className="text-center">
      <img src="/logo.webp" className="w-20 h-20 rounded-[24px] mx-auto glow" alt="AMITKODE"/>
      <h2 className="font-black text-2xl mt-4">Welcome back</h2>
      <p className="text-white/50 text-sm">Face ID ke OTP thi login karo</p>
    </div>
    <div className="mt-6"><LiquidTabs items={['Face ID','OTP']} active={mode==='face'?'Face ID':'OTP'} setActive={s=>setMode(s==='Face ID'?'face':'otp')}/></div>
    {mode==='face'?<div className="mt-8 text-center">
      <button onClick={startScan} className="relative w-44 h-44 mx-auto rounded-[44px] glass grid place-items-center spring active:scale-95 overflow-hidden">
        <ScanFace className={`w-24 h-24 spring ${scan==='done'?'text-[#2EE59D] scale-110':'text-white/85'}`} strokeWidth={1.2}/>
        {scan==='scanning'&&<span className="scanline absolute left-4 right-4 h-1 rounded-full bg-[#2EE59D]" style={{boxShadow:'0 0 24px #2EE59D'}}/>}
        {scan==='done'&&<span className="absolute inset-0 grid place-items-center bg-[#2EE59D]/15"><Check className="w-16 h-16 text-[#2EE59D] pop"/></span>}
      </button>
      <p className="mt-4 font-bold">{scan==='done'?'Unlocked ✓':scan==='scanning'?'Scanning…':'Tap to scan'}</p>
      <p className="text-white/40 text-xs mt-1">Demo auth — Supabase Auth plug-in ready</p>
    </div>:<div className="mt-8 text-center">
      <div className="flex justify-center" style={{gap:fused?0:12}}>
        {otp.map((d,i)=><input key={i} id={'otp-'+i} value={d} inputMode="numeric" onChange={e=>setDigit(i,e.target.value)}
          className="w-16 h-20 text-center text-3xl font-black glass spring"
          style={{borderRadius:fused?(i===0?'24px 0 0 24px':i===3?'0 24px 24px 0':'0'):'24px',borderColor:d?'#2EE59D':undefined,transform:d?'scale(1.05)':'scale(1)',background:fused?'rgba(46,229,157,.16)':undefined}}/>)}
      </div>
      <p className="mt-4 font-bold">{fused?'Verified ✓':'4-digit OTP nakho (demo: koi pan)'}</p>
      <button onClick={()=>{setOtp(['','','','']);setFused(false)}} className="text-[#2EE59D] text-sm font-bold mt-2">Reset</button>
    </div>}
  </div>;
}

/* ---------- App Card (extra motion: tilt + stagger) ---------- */
function AppCard({app,i,onOpen,saved,onSave}:{app:AppItem,i:number,onOpen:()=>void,saved:boolean,onSave:()=>void}){
  return <div className="glass rounded-[26px] p-4 rise spring-fast hover:-translate-y-1 active:scale-[.98] cursor-pointer"
    style={{animationDelay:(i%8)*60+'ms'}} onClick={onOpen}>
    <div className="flex items-start gap-3">
      <div className="w-14 h-14 shrink-0 rounded-[18px] grid place-items-center text-[28px] floaty" style={{background:`linear-gradient(145deg,${app.color}38,${app.color}14)`,border:`1px solid ${app.color}55`,animationDelay:i*.2+'s'}}>{app.icon}</div>
      <div className="flex-1 min-w-0">
        <p className="font-black truncate flex items-center gap-1">{app.name}{app.developer==='AMITKODE'&&<BadgeCheck className="w-4 h-4 text-[#2EE59D] shrink-0"/>}</p>
        <p className="text-white/45 text-xs truncate">{app.developer} · {app.category}</p>
        <p className="text-white/65 text-[13px] mt-1 line-clamp-2">{app.tagline}</p>
      </div>
      <button onClick={e=>{e.stopPropagation();onSave()}} className="spring-fast active:scale-75 shrink-0">
        <Bookmark className={`w-5 h-5 ${saved?'text-[#2EE59D] scale-125':'text-white/35'}`} fill={saved?'#2EE59D':'none'}/></button>
    </div>
    <div className="flex items-center gap-4 mt-3 text-xs font-bold text-white/55">
      <span className="flex items-center gap-1 text-[#FFC24D]"><Star className="w-3.5 h-3.5" fill="#FFC24D"/>{app.rating||'New'}</span>
      <span className="flex items-center gap-1"><Download className="w-3.5 h-3.5"/>{app.downloads}</span>
      <span>{app.size}</span><span className="ml-auto text-[#2EE59D]">GET</span>
    </div>
  </div>;
}

export default function Page(){
  const [view,setView]=useState<View>('home');
  const [apps,setApps]=useState<AppItem[]>(SEED_APPS);
  const [reviews,setReviews]=useState<Review[]>(SEED_REVIEWS);
  const [bugs,setBugs]=useState<BugReport[]>(SEED_BUGS);
  const [saved,setSaved]=useState<string[]>([]);
  const [user,setUser]=useState<string|null>(null);
  const [cat,setCat]=useState('All'); const [query,setQuery]=useState('');
  const [current,setCurrent]=useState<AppItem|null>(null);
  const [island,setIsland]=useState<string|null>(null);
  const [confirm,setConfirm]=useState<null|{title:string,sub:string,label:string,danger?:boolean,fn:()=>void}>(null);
  const [downloading,setDownloading]=useState<AppItem|null>(null);
  const [loading,setLoading]=useState(true);
  const [reactions,setReactions]=useState<Record<string,number>>({});
  const islandTimer=useRef<any>(null);
  const notify=(m:string)=>{setIsland(m);clearTimeout(islandTimer.current);islandTimer.current=setTimeout(()=>setIsland(null),3200)};

  useEffect(()=>{ setApps(store.get('apps',SEED_APPS)); setReviews(store.get('reviews',SEED_REVIEWS));
    setBugs(store.get('bugs',SEED_BUGS)); setSaved(store.get('saved',[])); setUser(store.get('user',null));
    const t=setTimeout(()=>setLoading(false),900); return ()=>clearTimeout(t); },[]);
  useEffect(()=>{store.set('apps',apps)},[apps]); useEffect(()=>{store.set('reviews',reviews)},[reviews]);
  useEffect(()=>{store.set('bugs',bugs)},[bugs]); useEffect(()=>{store.set('saved',saved)},[saved]);

  const approved=apps.filter(a=>a.status==='approved');
  const filtered=approved.filter(a=>(cat==='All'||a.category===cat)&&(a.name+a.developer+a.tagline+a.tags.join(' ')).toLowerCase().includes(query.toLowerCase()));
  const featured=approved[0];
  const go=(v:View)=>{setView(v);window.scrollTo({top:0,behavior:'smooth'})};
  const toggleSave=(id:string)=>{setSaved(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);notify(saved.includes(id)?'Saved mathi kadhyu':'Saved ✓')};
  const openApp=(a:AppItem)=>{setCurrent(a);setDownloading(null);go('detail')};

  const nav:[View,string,any][]=[['home','Home',Home],['explore','Explore',Compass],['upload','Upload',Upload],['profile','Profile',User]];

  return <div className="min-h-screen max-w-3xl mx-auto px-4 pb-32 relative">
    {/* ambient glow orbs */}
    <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 rounded-full opacity-25" style={{background:'radial-gradient(circle,#2EE59D55,transparent 65%)'}}/>
    <div className="pointer-events-none fixed top-1/3 -right-40 w-96 h-96 rounded-full opacity-15" style={{background:'radial-gradient(circle,#38BDF855,transparent 65%)'}}/>
    <DynamicIsland msg={island}/>
    {confirm&&<SplitConfirm title={confirm.title} sub={confirm.sub} confirmLabel={confirm.label} danger={confirm.danger}
      onCancel={()=>setConfirm(null)} onConfirm={()=>{confirm.fn();setConfirm(null)}}/>}

    {/* Header */}
    <header className="sticky top-0 z-40 -mx-4 px-4 pt-4 pb-3" style={{background:'linear-gradient(#050505 75%,transparent)'}}>
      <div className="flex items-center gap-3">
        <img src="/logo.webp" className="w-11 h-11 rounded-2xl glow" alt="AMITKODE"/>
        <div className="flex-1 min-w-0">
          <h1 className="font-black text-[17px] leading-tight tracking-tight">COMMUNITY <span className="text-[#2EE59D]">APP STORE</span></h1>
          <p className="text-white/45 text-[11px] font-semibold">by AMITKODE · phone thi j badhu</p>
        </div>
        <button onClick={()=>go('admin')} className="glass w-11 h-11 rounded-full grid place-items-center spring-fast active:scale-90 relative">
          <ShieldCheck className="w-5 h-5"/>{apps.some(a=>a.status==='pending')&&<span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#FF5D73] pop"/>}
        </button>
        <button onClick={()=>user?go('profile'):go('login')} className="spring-fast active:scale-90">
          {user?<span className="w-11 h-11 rounded-full bg-[#2EE59D] text-black font-black grid place-items-center">{user[0]}</span>
               :<span className="px-4 py-2.5 rounded-full bg-[#2EE59D] text-black font-black text-sm">Login</span>}
        </button>
      </div>
      {(view==='home'||view==='explore')&&<div className="relative mt-4 rise">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40"/>
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Apps, games, AI tools shodho…"
          className="w-full glass rounded-full py-3.5 pl-12 pr-4 font-semibold placeholder:text-white/35 spring"/>
        {query&&<button onClick={()=>setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/10 grid place-items-center pop"><X className="w-4 h-4"/></button>}
      </div>}
    </header>

    {view==='login'&&<LoginScreen notify={notify} onLogin={n=>{setUser(n);store.set('user',n);notify(`Welcome, ${n} ⚡`);go('home')}}/>}

    {(view==='home'||view==='explore')&&<>
      {view==='home'&&featured&&<section className="mt-2 rounded-[32px] p-6 relative overflow-hidden rise cursor-pointer spring-fast active:scale-[.99]" onClick={()=>openApp(featured)}
        style={{background:'linear-gradient(140deg,#0B2E1F,#071510 55%,#050505)',border:'1px solid rgba(46,229,157,.35)'}}>
        <span className="text-[11px] font-black tracking-[.2em] text-[#2EE59D] flex items-center gap-1"><Sparkles className="w-3.5 h-3.5"/> FEATURED</span>
        <div className="flex items-center gap-4 mt-3">
          <div className="text-6xl floaty">{featured.icon}</div>
          <div><h2 className="font-black text-2xl leading-tight">{featured.name}</h2>
          <p className="text-white/60 text-sm">{featured.tagline}</p></div>
        </div>
        <span className="inline-flex items-center gap-2 mt-5 bg-[#2EE59D] text-black font-black px-5 py-2.5 rounded-full spring-fast"><Download className="w-4 h-4"/> Get App</span>
      </section>}

      <div className="mt-5"><LiquidTabs items={CATEGORIES} active={cat} setActive={setCat}/></div>

      <h3 className="font-black text-lg mt-6 mb-3 flex items-center gap-2"><Zap className="w-5 h-5 text-[#2EE59D]"/>{cat==='All'?'Badha Apps':cat} <span className="text-white/35 text-sm font-bold">({filtered.length})</span></h3>
      {loading?<div className="grid sm:grid-cols-2 gap-3">{[1,2,3,4].map(i=><div key={i} className="skeleton rounded-[26px] h-32"/>)}</div>
      :filtered.length===0?<div className="text-center py-16 rise"><p className="text-5xl">🔍</p><p className="font-black mt-3">Kai malyu nahi</p><p className="text-white/45 text-sm">Biju naam try karo</p></div>
      :<div className="grid sm:grid-cols-2 gap-3">{filtered.map((a,i)=><AppCard key={a.id} app={a} i={i} saved={saved.includes(a.id)} onSave={()=>toggleSave(a.id)} onOpen={()=>openApp(a)}/>)}</div>}
    </>}

    {view==='detail'&&current&&<Detail app={current} reviews={reviews.filter(r=>r.appId===current.id)} bugs={bugs.filter(b=>b.appId===current.id)}
      saved={saved.includes(current.id)} onSave={()=>toggleSave(current.id)} back={()=>go('home')}
      downloading={downloading} setDownloading={setDownloading} notify={notify} setConfirm={setConfirm}
      reactionCount={reactions[current.id]||0} onReact={()=>setReactions(r=>({...r,[current.id]:(r[current.id]||0)+1}))}
      addReview={(stars:number,text:string)=>{setReviews(r=>[{id:'r'+Date.now(),appId:current.id,user:user||'Guest',stars,text,date:'Aaje'},...r]);notify('Review mukai gayo ⭐')}}
      addBug={(title:string,detail:string,severity:string)=>{setBugs(b=>[{id:'b'+Date.now(),appId:current.id,title,detail,severity,status:'Open',date:'Aaje'},...b]);notify('Bug report moklai gayo 🐛')}}/>}

    {view==='upload'&&<UploadForm user={user} goLogin={()=>go('login')} notify={notify}
      onSubmit={(a:AppItem)=>{setApps(x=>[a,...x]);notify('App admin approval ma gayo ✓');go('home')}}/>}

    {view==='profile'&&<div className="pt-4 rise">
      <div className="glass rounded-[32px] p-6 text-center">
        <span className="w-20 h-20 rounded-full bg-[#2EE59D] text-black font-black text-3xl grid place-items-center mx-auto glow">{(user||'G')[0]}</span>
        <h2 className="font-black text-xl mt-3">{user||'Guest'}</h2>
        <p className="text-white/45 text-sm">{user?'Developer · Surat, Gujarat':'Login karo tamara apps mate'}</p>
        {!user&&<button onClick={()=>go('login')} className="mt-4 bg-[#2EE59D] text-black font-black px-6 py-3 rounded-full spring-fast active:scale-95">Login</button>}
        {user&&<button onClick={()=>setConfirm({title:'Logout karvu chhe?',sub:'Fari login kari shakso game tyare.',label:'Logout',danger:true,fn:()=>{setUser(null);store.set('user',null);notify('Logout thai gayu')}})}
          className="mt-4 glass px-6 py-3 rounded-full font-bold spring-fast active:scale-95">Logout</button>}
      </div>
      <h3 className="font-black mt-6 mb-3">Saved Apps ({saved.length})</h3>
      <div className="grid sm:grid-cols-2 gap-3">{approved.filter(a=>saved.includes(a.id)).map((a,i)=><AppCard key={a.id} app={a} i={i} saved onSave={()=>toggleSave(a.id)} onOpen={()=>openApp(a)}/>)}</div>
      {saved.length===0&&<p className="text-white/40 text-sm">Haji kai save karyu nathi. Bookmark dabavo app par.</p>}
      <h3 className="font-black mt-6 mb-3">Mara Uploads</h3>
      <div className="space-y-2">{apps.filter(a=>a.developer===(user||'')).map(a=><div key={a.id} className="glass rounded-2xl p-4 flex items-center gap-3">
        <span className="text-2xl">{a.icon}</span><span className="font-bold flex-1">{a.name}</span>
        <span className={`text-xs font-black px-3 py-1 rounded-full ${a.status==='approved'?'bg-[#2EE59D]/20 text-[#2EE59D]':'bg-[#FBBF24]/20 text-[#FBBF24]'}`}>{a.status}</span></div>)}
      {apps.filter(a=>a.developer===(user||'')).length===0&&<p className="text-white/40 text-sm">Haji app upload karyo nathi.</p>}</div>
    </div>}

    {view==='admin'&&<div className="pt-4 rise">
      <h2 className="font-black text-xl flex items-center gap-2"><ShieldCheck className="text-[#2EE59D]"/> Admin Approval Queue</h2>
      <p className="text-white/45 text-sm mt-1">Navi apps check kari ne approve karo. (Demo admin — Supabase RLS thi secure thashe)</p>
      <div className="space-y-3 mt-5">
        {apps.filter(a=>a.status==='pending').map(a=><div key={a.id} className="glass rounded-[26px] p-4 rise">
          <div className="flex gap-3"><span className="text-4xl">{a.icon}</span>
            <div className="flex-1"><p className="font-black">{a.name}</p><p className="text-white/45 text-xs">{a.developer} · {a.category} · v{a.version}</p>
            <p className="text-white/65 text-sm mt-1">{a.tagline}</p></div></div>
          <div className="flex gap-3 mt-4">
            <button onClick={()=>setConfirm({title:`${a.name} reject karvu?`,sub:'Developer ne fari upload karvu padshe.',label:'Reject',danger:true,fn:()=>{setApps(x=>x.filter(y=>y.id!==a.id));notify('App reject thayo')}})}
              className="flex-1 py-3 rounded-full glass font-bold spring-fast active:scale-95 flex items-center justify-center gap-2"><Trash2 className="w-4 h-4"/>Reject</button>
            <button onClick={()=>{setApps(x=>x.map(y=>y.id===a.id?{...y,status:'approved'}:y));notify(`${a.name} live thai gayu 🎉`)}}
              className="flex-1 py-3 rounded-full bg-[#2EE59D] text-black font-black spring-fast active:scale-95 flex items-center justify-center gap-2"><Check className="w-4 h-4"/>Approve</button>
          </div></div>)}
        {apps.every(a=>a.status!=='pending')&&<div className="text-center py-14"><p className="text-5xl">✅</p><p className="font-black mt-3">Queue khali chhe</p><p className="text-white/45 text-sm">Badhi apps approve thai gayi</p></div>}
      </div>
      <h3 className="font-black mt-8 mb-3">Bug Reports ({bugs.length})</h3>
      <div className="space-y-2">{bugs.map(b=><div key={b.id} className="glass rounded-2xl p-4 flex gap-3">
        <Bug className="w-5 h-5 text-[#FF5D73] shrink-0"/><div className="flex-1"><p className="font-bold text-sm">{b.title}</p><p className="text-white/45 text-xs">{b.detail}</p></div>
        <span className="text-xs font-black text-[#2EE59D]">{b.status}</span></div>)}</div>
    </div>}

    {/* Footer / support */}
    <footer className="mt-14 glass rounded-[28px] p-5 text-center">
      <p className="font-black">AMITKODE ne support karo ⚡</p>
      <p className="text-white/45 text-xs mt-1">Instagram @amitkode.dev · YouTube @theamitkode</p>
      <div className="flex justify-center gap-3 mt-4">
        <a href="https://youtube.com/@oneshot_ytss?si=FCcjdiobOz5Yz4R4x" target="_blank" className="glass px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 spring-fast active:scale-90"><Youtube className="w-4 h-4 text-[#FF5D73]"/>YouTube</a>
        <a href="https://www.instagram.com/amit.shingad?evlk=MXZjd3JwMjc3MmZqbw==" target="_blank" className="glass px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 spring-fast active:scale-90"><Instagram className="w-4 h-4 text-[#F472B6]"/>Instagram</a>
        <a href="https://t.me/ai_to_make_master" target="_blank" className="glass px-4 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 spring-fast active:scale-90"><MessageCircle className="w-4 h-4 text-[#38BDF8]"/>Telegram</a>
      </div>
      <p className="text-white/30 text-[11px] mt-4">Community App Store v1 · Demo data · Supabase-ready</p>
    </footer>

    {/* Liquid dock bottom nav */}
    <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 glass-strong rounded-full p-1.5 flex gap-1" style={{boxShadow:'0 22px 50px rgba(0,0,0,.65)'}}>
      {nav.map(([v,label,Icon])=>{const active=view===v||(v==='home'&&view==='detail');
        return <button key={v} onClick={()=>go(v)} className={`relative flex items-center gap-2 px-4 py-3 rounded-full font-black text-[13px] spring active:scale-90 ${active?'bg-[#2EE59D] text-black':'text-white/55'}`}
          style={active?{boxShadow:'0 8px 26px rgba(46,229,157,.5)'}:{}}>
          <Icon className="w-5 h-5"/>{active&&<span className="pop">{label}</span>}</button>})}
    </nav>
  </div>;
}

function Detail({app,reviews,bugs,saved,onSave,back,downloading,setDownloading,notify,setConfirm,reactionCount,onReact,addReview,addBug}:any){
  const [stars,setStars]=useState(0); const [text,setText]=useState('');
  const [bugTitle,setBugTitle]=useState(''); const [bugDetail,setBugDetail]=useState(''); const [sev,setSev]=useState('Medium');
  const [tab,setTab]=useState('Reviews');
  return <div className="pt-2 rise">
    <button onClick={back} className="glass w-10 h-10 rounded-full grid place-items-center spring-fast active:scale-90"><ChevronLeft/></button>
    <div className="flex gap-4 mt-4">
      <div className="w-24 h-24 rounded-[28px] grid place-items-center text-5xl floaty shrink-0" style={{background:`linear-gradient(145deg,${app.color}40,${app.color}14)`,border:`1px solid ${app.color}66`}}>{app.icon}</div>
      <div className="min-w-0">
        <h2 className="font-black text-2xl leading-tight">{app.name}</h2>
        <p className="text-[#2EE59D] font-bold text-sm flex items-center gap-1">{app.developer}{app.developer==='AMITKODE'&&<BadgeCheck className="w-4 h-4"/>}</p>
        <p className="text-white/55 text-sm mt-1">{app.tagline}</p>
        <div className="flex gap-2 mt-2 flex-wrap">{app.tags.map((t:string)=><span key={t} className="glass px-2.5 py-1 rounded-full text-[11px] font-bold">{t}</span>)}</div>
      </div>
    </div>
    <div className="grid grid-cols-4 gap-2 mt-5 text-center">
      {[[app.rating||'New','Rating'],[app.downloads,'Downloads'],[app.size,'Size'],['v'+app.version,'Version']].map(([v,l])=>
        <div key={l} className="glass rounded-2xl py-3"><p className="font-black">{v}</p><p className="text-white/40 text-[11px] font-bold">{l}</p></div>)}
    </div>
    <div className="flex gap-3 mt-5">
      <button onClick={()=>setConfirm({title:`${app.name} download karvu?`,sub:`${app.size} · v${app.version} · ${app.developer}`,label:'Download',fn:()=>setDownloading(app)})}
        className="flex-1 bg-[#2EE59D] text-black font-black py-4 rounded-full flex items-center justify-center gap-2 spring-fast active:scale-95 glow">
        <Download className="w-5 h-5"/>Download</button>
      <MagneticSave saved={saved} onToggle={onSave}/>
    </div>
    {downloading?.id===app.id&&<div className="mt-4"><LiveDownload app={app} onDone={()=>notify(`${app.name} ready ✓`)}/></div>}

    <div className="flex gap-2 mt-6 overflow-x-auto no-scrollbar">
      {app.screenshots.map((s:string,i:number)=><div key={s} className="shrink-0 w-36 h-56 rounded-[24px] grid place-items-center text-center p-3 rise"
        style={{background:`linear-gradient(160deg,${app.color}30,#0a0a0a)`,border:`1px solid ${app.color}44`,animationDelay:i*90+'ms'}}>
        <div><p className="text-4xl">{app.icon}</p><p className="font-black text-sm mt-2">{s}</p></div></div>)}
    </div>
    <p className="text-white/70 leading-relaxed mt-5">{app.description}</p>
    <p className="text-white/35 text-xs mt-2">Updated {app.updated} · {app.ratings} ratings</p>

    <div className="mt-7 text-center">
      <p className="font-black mb-3">Reaction aapo {reactionCount>0&&<span className="text-[#2EE59D]">· {reactionCount}</span>}</p>
      <ReactionDock onReact={e=>{onReact();notify(`${e} reaction moklai`)}}/>
    </div>

    <div className="mt-8"><LiquidTabs items={['Reviews','Bug Report']} active={tab} setActive={setTab}/></div>
    {tab==='Reviews'?<div className="mt-5 rise">
      <div className="glass rounded-[26px] p-5">
        <p className="font-black mb-2">Tamaro rating</p>
        <LiquidRating value={stars} onRate={setStars}/>
        <div className="flex gap-2 mt-4">
          <input value={text} onChange={e=>setText(e.target.value)} placeholder="Review lakho…"
            className="flex-1 glass rounded-full px-4 py-3 font-semibold placeholder:text-white/35 min-w-0"/>
          <button disabled={!stars||!text.trim()} onClick={()=>{addReview(stars,text.trim());setText('');setStars(0)}}
            className="w-12 h-12 rounded-full bg-[#2EE59D] text-black grid place-items-center spring-fast active:scale-90 disabled:opacity-30 shrink-0"><Send className="w-5 h-5"/></button>
        </div></div>
      <div className="space-y-3 mt-4">{reviews.map((r:Review,i:number)=><div key={r.id} className="glass rounded-[24px] p-4 rise" style={{animationDelay:i*60+'ms'}}>
        <div className="flex items-center gap-3"><span className="w-9 h-9 rounded-full bg-white/10 grid place-items-center font-black">{r.user[0]}</span>
          <span className="font-bold flex-1">{r.user}</span><span className="text-white/35 text-xs">{r.date}</span></div>
        <p className="text-[#FFC24D] mt-2">{'★'.repeat(r.stars)}<span className="text-white/20">{'★'.repeat(5-r.stars)}</span></p>
        <p className="text-white/70 text-sm mt-1">{r.text}</p></div>)}
        {reviews.length===0&&<p className="text-white/40 text-sm">Pehlo review tame aapo!</p>}</div>
    </div>:<div className="mt-5 rise">
      <div className="glass rounded-[26px] p-5 space-y-3">
        <p className="font-black flex items-center gap-2"><Bug className="text-[#FF5D73]"/> Bug report karo</p>
        <input value={bugTitle} onChange={e=>setBugTitle(e.target.value)} placeholder="Bug nu title" className="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35"/>
        <textarea value={bugDetail} onChange={e=>setBugDetail(e.target.value)} placeholder="Shu thayu? Kyare thayu?" rows={3} className="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35"/>
        <LiquidTabs items={['Low','Medium','High']} active={sev} setActive={setSev}/>
        <button disabled={!bugTitle.trim()} onClick={()=>setConfirm({title:'Bug report mokalvu?',sub:`${bugTitle} · ${sev} severity`,label:'Moklo',fn:()=>{addBug(bugTitle.trim(),bugDetail.trim(),sev);setBugTitle('');setBugDetail('')}})}
          className="w-full bg-[#FF5D73] text-white font-black py-4 rounded-full spring-fast active:scale-95 disabled:opacity-30">Report Moklo</button>
      </div>
      <div className="space-y-2 mt-4">{bugs.map((b:BugReport)=><div key={b.id} className="glass rounded-2xl p-4 flex gap-3">
        <Bug className="w-5 h-5 text-[#FF5D73] shrink-0"/><div className="flex-1"><p className="font-bold text-sm">{b.title}</p><p className="text-white/45 text-xs">{b.detail}</p></div>
        <span className="text-xs font-black text-[#2EE59D]">{b.status}</span></div>)}</div>
    </div>}
  </div>;
}

function UploadForm({user,goLogin,notify,onSubmit}:any){
  const [f,setF]=useState({name:'',tagline:'',description:'',category:'Tools',icon:'📱',apkUrl:'',version:'1.0',size:'5 MB'});
  const [progress,setProgress]=useState(-1);
  const set=(k:string,v:string)=>setF(x=>({...x,[k]:v}));
  const submit=()=>{ if(!f.name.trim()||!f.tagline.trim()){notify('Naam ane tagline jaruri chhe');return}
    setProgress(0);
    const iv=setInterval(()=>setProgress(p=>{ if(p>=100){clearInterval(iv);
      onSubmit({id:'app-'+Date.now(),name:f.name.trim(),developer:user||'Guest Dev',category:f.category,tagline:f.tagline.trim(),
        description:f.description.trim()||f.tagline.trim(),icon:f.icon||'📱',color:'#2EE59D',rating:0,ratings:0,downloads:'0',
        size:f.size,version:f.version,updated:'Aaje',tags:[f.category],apkUrl:f.apkUrl||undefined,status:'pending',screenshots:['Preview']});
      return 100} return p+Math.random()*16+6 }),180); };
  if(!user) return <div className="text-center pt-16 rise"><p className="text-6xl">🚀</p>
    <h2 className="font-black text-xl mt-4">App upload karva login karo</h2>
    <button onClick={goLogin} className="mt-5 bg-[#2EE59D] text-black font-black px-7 py-3.5 rounded-full spring-fast active:scale-95">Login</button></div>;
  const input="w-full glass rounded-2xl px-4 py-3.5 font-semibold placeholder:text-white/35";
  return <div className="pt-4 rise max-w-lg mx-auto">
    <h2 className="font-black text-xl">Navo App Upload 🚀</h2>
    <p className="text-white/45 text-sm mt-1">Admin approval pachhi badha ne dekhashe.</p>
    <div className="space-y-3 mt-5">
      <div className="flex gap-3">
        <input value={f.icon} onChange={e=>set('icon',e.target.value)} maxLength={2} className="w-20 glass rounded-2xl text-center text-3xl py-2"/>
        <input value={f.name} onChange={e=>set('name',e.target.value)} placeholder="App nu naam *" className={input}/>
      </div>
      <input value={f.tagline} onChange={e=>set('tagline',e.target.value)} placeholder="Ek line ma tagline *" className={input}/>
      <textarea value={f.description} onChange={e=>set('description',e.target.value)} placeholder="Full description" rows={4} className={input}/>
      <LiquidTabs items={CATEGORIES.slice(1)} active={f.category} setActive={s=>set('category',s)}/>
      <div className="flex gap-3">
        <input value={f.version} onChange={e=>set('version',e.target.value)} placeholder="Version" className={input}/>
        <input value={f.size} onChange={e=>set('size',e.target.value)} placeholder="Size" className={input}/>
      </div>
      <input value={f.apkUrl} onChange={e=>set('apkUrl',e.target.value)} placeholder="APK / download link (https://…)" className={input}/>
      {progress>=0&&<div className="glass rounded-[24px] p-4 rise">
        <div className="flex justify-between font-black text-sm"><span>{progress>=100?'Upload thai gayu ✓':'Uploading…'}</span><span className="text-[#2EE59D]">{Math.min(100,Math.floor(progress))}%</span></div>
        <div className="h-3 rounded-full bg-white/10 mt-3 overflow-hidden"><div className="h-full rounded-full spring" style={{width:Math.min(100,progress)+'%',background:'linear-gradient(90deg,#1DB87A,#2EE59D,#7CFFC4)',boxShadow:'0 0 16px rgba(46,229,157,.8)'}}/></div>
      </div>}
      <button onClick={submit} disabled={progress>=0&&progress<100}
        className="w-full bg-[#2EE59D] text-black font-black py-4 rounded-full spring-fast active:scale-95 glow disabled:opacity-40 flex items-center justify-center gap-2">
        <Upload className="w-5 h-5"/>Approval Mate Moklo</button>
    </div>
  </div>;
}
