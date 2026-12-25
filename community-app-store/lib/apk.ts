// Browser-side APK inspection — no server, no paid service (₹0).
// Parses ZIP structure, binary AndroidManifest.xml, SHA-256 and the
// APK Signing Block v2 certificate. This is INSPECTION, not malware
// scanning: scan_status stays 'scan_unavailable' for manual review.
export type ApkReport = {
  packageName: string; versionName: string; versionCode: number;
  minSdk: number; targetSdk: number; permissions: string[];
  highRisk: string[]; services: string[]; receivers: string[];
  debuggable: boolean; sha256: string; certSha256: string;
  signatureV2: boolean; sizeBytes: number; entryCount: number;
};
const HIGH_RISK: Record<string,string> = {
  'android.permission.READ_SMS':'SMS vachvu','android.permission.SEND_SMS':'SMS mokalvu',
  'android.permission.RECEIVE_SMS':'SMS melavvu','android.permission.READ_CALL_LOG':'Call log',
  'android.permission.CALL_PHONE':'Call karvo','android.permission.SYSTEM_ALERT_WINDOW':'Bija app upar overlay',
  'android.permission.REQUEST_INSTALL_PACKAGES':'Bija apps install karva',
  'android.permission.BIND_ACCESSIBILITY_SERVICE':'Accessibility service',
  'android.permission.BIND_DEVICE_ADMIN':'Device admin',
  'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE':'Notification vachva',
  'android.permission.READ_CONTACTS':'Contacts','android.permission.ACCESS_FINE_LOCATION':'Exact location',
  'android.permission.RECORD_AUDIO':'Microphone','android.permission.CAMERA':'Camera',
  'android.permission.QUERY_ALL_PACKAGES':'Badha installed apps jova',
};
export const highRiskLabel = (p:string)=>HIGH_RISK[p]||p.split('.').pop()||p;
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');

async function inflate(data:Uint8Array, method:number):Promise<Uint8Array>{
  if(method===0) return data;
  if(method!==8) throw new Error('APK compression supported nathi');
  const ds=new DecompressionStream('deflate-raw');
  const buf=await new Response(new Blob([data as BlobPart]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}

function parseAxml(buf:Uint8Array){
  const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
  if(dv.getUint16(0,true)!==0x0003) throw new Error('AndroidManifest.xml valid nathi');
  let strings:string[]=[]; const elements:{name:string,attrs:Record<string,string>}[]=[];
  let off=8;
  while(off+8<=buf.length){
    const type=dv.getUint16(off,true), size=dv.getUint32(off+4,true);
    if(size<8||off+size>buf.length+8) break;
    if(type===0x0001){ // string pool
      const count=dv.getUint32(off+8,true), flags=dv.getUint32(off+16,true);
      const start=dv.getUint32(off+20,true), utf8=!!(flags&0x100);
      strings=[];
      for(let i=0;i<count;i++){
        let p=off+start+dv.getUint32(off+28+i*4,true); let s='';
        if(utf8){ let l=buf[p++]; if(l&0x80){l=((l&0x7f)<<8)|buf[p++];}
          let bl=buf[p++]; if(bl&0x80){bl=((bl&0x7f)<<8)|buf[p++];}
          s=new TextDecoder().decode(buf.subarray(p,p+bl));
        } else { let l=dv.getUint16(p,true); p+=2;
          if(l&0x8000){l=((l&0x7fff)<<16)|dv.getUint16(p,true);p+=2;}
          for(let j=0;j<l;j++) s+=String.fromCharCode(dv.getUint16(p+j*2,true)); }
        strings.push(s);
      }
    } else if(type===0x0102){ // start element
      const name=strings[dv.getUint32(off+20,true)]||'';
      const attrStart=dv.getUint16(off+24,true), attrSize=dv.getUint16(off+26,true), attrCount=dv.getUint16(off+28,true);
      const attrs:Record<string,string>={};
      for(let i=0;i<attrCount;i++){
        const a=off+16+attrStart+i*attrSize;
        const an=strings[dv.getUint32(a+4,true)]||'';
        const raw=dv.getInt32(a+8,true), dtype=buf[a+15], data=dv.getUint32(a+16,true);
        attrs[an]= raw>=0 ? (strings[raw]??'') :
          dtype===0x10||dtype===0x11 ? String(data|0) :
          dtype===0x12 ? (data?'true':'false') :
          dtype===0x03 ? (strings[data]??'') : String(data);
      }
      elements.push({name,attrs});
    }
    off+=size;
  }
  return elements;
}

async function certFromSigningBlock(buf:Uint8Array, cdOffset:number):Promise<{v2:boolean,cert:string}>{
  const magic='APK Sig Block 42';
  if(cdOffset<32) return {v2:false,cert:''};
  const foot=cdOffset-24;
  const m=new TextDecoder().decode(buf.subarray(foot+8,foot+24));
  if(m!==magic) return {v2:false,cert:''};
  const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
  const blockSize=Number(dv.getBigUint64(foot,true));
  const start=cdOffset-(blockSize+8);
  let p=start+8; const end=foot;
  while(p+12<=end){
    const len=Number(dv.getBigUint64(p,true)); if(len<4||p+8+len>end+8) break;
    const id=dv.getUint32(p+8,true);
    if(id===0x7109871a){ // v2 signer block
      try{
        let q=p+12;
        const rd=()=>{const l=dv.getUint32(q,true);q+=4;const s=q;q+=l;return [s,l] as const;};
        rd(); // signers seq wrapper is length-prefixed signer
        // q now after first signer length; signed-data is first field
        const [sd]=rd(); let r=sd;
        const rd2=()=>{const l=dv.getUint32(r,true);r+=4;const s=r;r+=l;return [s,l] as const;};
        rd2(); // digests
        const [certs]=rd2(); // certificates seq
        const clen=dv.getUint32(certs,true);
        const cert=buf.subarray(certs+4,certs+4+clen);
        return {v2:true,cert:hex(await crypto.subtle.digest('SHA-256',cert as BufferSource))};
      }catch{ return {v2:true,cert:''}; }
    }
    p+=8+len;
  }
  return {v2:true,cert:''};
}

export async function inspectApk(file:File):Promise<ApkReport>{
  if(file.size>50*1048576) throw new Error('APK 50 MB thi moto chhe (free limit)');
  const buf=new Uint8Array(await file.arrayBuffer());
  const dv=new DataView(buf.buffer);
  // EOCD
  let eocd=-1;
  for(let i=buf.length-22;i>=Math.max(0,buf.length-66000);i--)
    if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
  if(eocd<0) throw new Error('Aa real APK/ZIP nathi');
  const count=dv.getUint16(eocd+10,true), cdSize=dv.getUint32(eocd+12,true), cdOff=dv.getUint32(eocd+16,true);
  if(count>10000) throw new Error('APK ma bahu badhi files chhe (zip-bomb risk)');
  const entries=new Map<string,{method:number,comp:number,uncomp:number,off:number}>();
  let p=cdOff,totalUncomp=0;
  for(let i=0;i<count&&p+46<=buf.length;i++){
    if(dv.getUint32(p,true)!==0x02014b50) break;
    const method=dv.getUint16(p+10,true), comp=dv.getUint32(p+20,true), uncomp=dv.getUint32(p+24,true);
    const nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true);
    const off=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(buf.subarray(p+46,p+46+nl));
    entries.set(name,{method,comp,uncomp,off}); totalUncomp+=uncomp;
    p+=46+nl+xl+cl;
  }
  if(totalUncomp>500*1048576||totalUncomp>Math.max(file.size*100,100*1048576))
    throw new Error('APK unzip size bahu moti chhe (zip-bomb risk)');
  if(!entries.has('AndroidManifest.xml')) throw new Error('AndroidManifest.xml nathi — aa APK nathi (AAB/XAPK nahi chale)');
  if(![...entries.keys()].some(n=>/^classes\d*\.dex$/.test(n))) throw new Error('classes.dex nathi — aa installable APK nathi');
  const extract=async(name:string)=>{
    const e=entries.get(name)!;
    const nl=dv.getUint16(e.off+26,true), xl=dv.getUint16(e.off+28,true);
    const start=e.off+30+nl+xl;
    return inflate(buf.subarray(start,start+e.comp),e.method);
  };
  const els=parseAxml(await extract('AndroidManifest.xml'));
  const manifest=els.find(e=>e.name==='manifest');
  if(!manifest?.attrs.package) throw new Error('Manifest ma package name nathi');
  if(manifest.attrs.split) throw new Error('Split APK nahi chale — full APK aapo');
  const sdk=els.find(e=>e.name==='uses-sdk');
  const app=els.find(e=>e.name==='application');
  const permissions=[...new Set(els.filter(e=>e.name.startsWith('uses-permission')).map(e=>e.attrs.name).filter(Boolean))];
  const comp=(tag:string)=>els.filter(e=>e.name===tag).map(e=>
    [e.attrs.name,e.attrs.permission].filter(Boolean).join(' · ')).filter(Boolean);
  const services=comp('service'), receivers=comp('receiver');
  const highRisk=permissions.filter(x=>HIGH_RISK[x]);
  for(const s of [...services,...receivers])
    for(const k of Object.keys(HIGH_RISK)) if(s.includes(k)&&!highRisk.includes(k)) highRisk.push(k);
  const {v2,cert}=await certFromSigningBlock(buf,cdOff);
  const v1=[...entries.keys()].some(n=>/^META-INF\/.*\.(RSA|DSA|EC)$/i.test(n));
  if(!v2&&!v1) throw new Error('APK signed nathi — signed release APK aapo');
  return {
    packageName:manifest.attrs.package,
    versionName:manifest.attrs.versionName||'1.0',
    versionCode:parseInt(manifest.attrs.versionCode||'0',10)||0,
    minSdk:parseInt(sdk?.attrs.minSdkVersion||'0',10)||0,
    targetSdk:parseInt(sdk?.attrs.targetSdkVersion||'0',10)||0,
    permissions, highRisk, services, receivers,
    debuggable:app?.attrs.debuggable==='true',
    sha256:hex(await crypto.subtle.digest('SHA-256',buf as BufferSource)),
    certSha256:cert, signatureV2:v2, sizeBytes:file.size, entryCount:count,
  };
}
