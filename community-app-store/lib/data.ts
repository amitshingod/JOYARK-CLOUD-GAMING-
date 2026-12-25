// Data layer — Supabase is the real source when NEXT_PUBLIC_SUPABASE_ANON_KEY
// is set (see lib/supabase.ts + supabase/schema.sql). Seed arrays below are
// only the honest offline/demo fallback shown until the key is pasted in.
export type AppItem = {
  id: string; name: string; developer: string; category: string;
  tagline: string; description: string; icon: string; color: string;
  rating: number; ratings: number; downloads: string; downloadsCount?: number;
  size: string; version: string; updated: string; tags: string[];
  apkUrl?: string; iconUrl?: string; screenshotUrls?: string[];
  packageName?: string; ownerId?: string; createdAt?: string;
  status: 'approved' | 'pending' | 'rejected'; screenshots: string[];
};
export const fmtCount = (n?: number) =>
  n == null ? '0' : n >= 100000 ? (n / 100000).toFixed(1) + 'L'
  : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
export type Review = { id: string; appId: string; user: string; stars: number; text: string; date: string };
export type BugReport = { id: string; appId: string; title: string; detail: string; severity: string; status: string; date: string };

export const CATEGORIES = ['All','Music','Games','Tools','AI','Education','Social','Finance','Health'];

export const SEED_APPS: AppItem[] = [
 {id:'8d-audio',name:'8D Audio Engine',developer:'AMITKODE',category:'Music',tagline:'Koi pan music ne 8D spatial sound ma fervi do',description:'Real-time 360° spatial audio ane left-to-right panning. YouTube Music jevi apps nu audio capture kari ne Bluetooth headphones ma 8D effect aape chhe. Local file mode pan chhe.',icon:'🎧',color:'#2EE59D',rating:4.8,ratings:132,downloads:'1.2K',size:'0.7 MB',version:'1.1',updated:'24 Dec 2026',tags:['8D','Spatial','Bluetooth'],apkUrl:'https://8d-audio-engine.vercel.app',status:'approved',screenshots:['360° Mode','Left-Right','Live Status']},
 {id:'island',name:'Island Survival',developer:'AMITKODE',category:'Games',tagline:'First-person island survival, volcano sathe',description:'Nana island par survival: zaad kaapo, patthar todo, coconut khaav, campfire, day-night cycle, swimming. Mobile joystick + Free Fire style controls.',icon:'🏝️',color:'#38BDF8',rating:4.6,ratings:98,downloads:'850',size:'Web',version:'2.0',updated:'24 Dec 2026',tags:['Survival','3D','Godot'],apkUrl:'https://island-survival-gamma.vercel.app',status:'approved',screenshots:['Volcano','Hotbar','Night']},
 {id:'ai-audio',name:'AI Audio Studio',developer:'AMITKODE',category:'AI',tagline:'AI stem separation + multitrack remix',description:'Demucs thi vocals/music alag karo, multitrack editor, 8D audio, effects ane export. Login vagar, free.',icon:'🎚️',color:'#A78BFA',rating:4.7,ratings:76,downloads:'640',size:'Web',version:'1.0',updated:'23 Dec 2026',tags:['AI','Demucs','Remix'],apkUrl:'https://ai-audio-studio-amitshingods-projects.vercel.app',status:'approved',screenshots:['Stems','Editor','Export']},
 {id:'meal',name:'Smart Gujarati Meal Planner',developer:'Community Dev',category:'Health',tagline:'Darroj nu Gujarati jamvanu plan karo',description:'Demo listing — athvadiya nu meal plan, shopping list ane nutrition tips Gujarati ma.',icon:'🍛',color:'#FBBF24',rating:4.4,ratings:41,downloads:'320',size:'4.1 MB',version:'0.9',updated:'20 Dec 2026',tags:['Food','Gujarati'],status:'approved',screenshots:['Plan','List']},
 {id:'diamond',name:'Diamond Diary',developer:'Community Dev',category:'Tools',tagline:'Diamond kaam no hisab-kitab',description:'Demo listing — roj no kaam, vajan ane payment no record phone ma j.',icon:'💎',color:'#67E8F9',rating:4.5,ratings:57,downloads:'410',size:'3.2 MB',version:'2.0',updated:'18 Dec 2026',tags:['Hisab','Surat'],status:'approved',screenshots:['Diary','Report']},
 {id:'anime-edit',name:'Anime Edit Maker',developer:'Community Dev',category:'Tools',tagline:'Anime fight edits banavo phone thi',description:'Demo listing — sakuga style edits, speed ramp ane effects sathe reel-ready export.',icon:'⚔️',color:'#F472B6',rating:4.3,ratings:88,downloads:'1.5K',size:'18 MB',version:'1.4',updated:'15 Dec 2026',tags:['Anime','Video'],status:'approved',screenshots:['Editor','Effects']},
 {id:'pending-1',name:'Study Notes AI',developer:'New Dev',category:'Education',tagline:'Photo thi notes banavo',description:'Admin approval ni raah jove chhe (demo).',icon:'📚',color:'#34D399',rating:0,ratings:0,downloads:'0',size:'6 MB',version:'0.1',updated:'24 Dec 2026',tags:['AI','Study'],status:'pending',screenshots:['Scan']},
 {id:'pending-2',name:'Kirana Hisab',developer:'New Dev',category:'Finance',tagline:'Dukan no udhar hisab',description:'Admin approval ni raah jove chhe (demo).',icon:'🧾',color:'#FCA5A5',rating:0,ratings:0,downloads:'0',size:'2 MB',version:'0.1',updated:'24 Dec 2026',tags:['Hisab'],status:'pending',screenshots:['Ledger']},
];

export const SEED_REVIEWS: Review[] = [
 {id:'r1',appId:'8d-audio',user:'Rahul S.',stars:5,text:'Bluetooth ma 8D effect ekdam mast laage chhe!',date:'24 Dec'},
 {id:'r2',appId:'8d-audio',user:'Priya',stars:4,text:'Local file mode pan saras chhe.',date:'24 Dec'},
 {id:'r3',appId:'island',user:'Dev',stars:5,text:'Phone par aavi game? Volcano joine maja aavi!',date:'24 Dec'},
 {id:'r4',appId:'ai-audio',user:'Varun',stars:5,text:'Stem separation free ma male e best chhe.',date:'23 Dec'},
];
export const SEED_BUGS: BugReport[] = [
 {id:'b1',appId:'8d-audio',title:'Echo loop thato hato',detail:'v1.1 ma fix thai gayu.',severity:'High',status:'Fixed',date:'24 Dec'},
 {id:'b2',appId:'island',title:'Camera vadhare faratu hatu',detail:'Sensitivity fix karyu.',severity:'Medium',status:'Fixed',date:'24 Dec'},
];
