import Link from 'next/link';
export function LegalPage({title,updated,children}:{title:string,updated:string,children:React.ReactNode}){
  return <main className="min-h-screen max-w-2xl mx-auto px-4 py-8">
    <Link href="/" className="text-[#2EE59D] font-black text-sm">← Community App Store</Link>
    <div className="flex items-center gap-3 mt-6">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="AMITKODE" className="w-12 h-12 rounded-2xl"/>
      <div><h1 className="font-black text-2xl leading-tight">{title}</h1>
      <p className="text-white/45 text-xs font-bold">Community App Store by AMITKODE · Updated {updated}</p></div>
    </div>
    <div className="mt-6 space-y-5 text-white/75 leading-relaxed text-[15px] [&_h2]:font-black [&_h2]:text-white [&_h2]:text-lg [&_h2]:mt-7 [&_li]:ml-5 [&_li]:list-disc [&_a]:text-[#2EE59D] [&_a]:font-bold">
      {children}
    </div>
    <footer className="mt-10 glass rounded-[24px] p-5 text-sm text-white/55">
      <p className="font-black text-white">Sampark / Contact</p>
      <p className="mt-1">Email: <a className="text-[#2EE59D] font-bold" href="mailto:amitkode.dev@gmail.com">amitkode.dev@gmail.com</a> ·
      Telegram: <a className="text-[#2EE59D] font-bold" href="https://t.me/ai_to_make_master" target="_blank" rel="noreferrer">t.me/ai_to_make_master</a></p>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-bold">
        <Link href="/privacy" className="text-[#2EE59D]">Privacy</Link>
        <Link href="/terms" className="text-[#2EE59D]">Terms</Link>
        <Link href="/developer-agreement" className="text-[#2EE59D]">Developer Agreement</Link>
        <Link href="/content-policy" className="text-[#2EE59D]">Content Policy</Link>
        <Link href="/grievance" className="text-[#2EE59D]">Grievance</Link>
      </p>
    </footer>
  </main>;
}
