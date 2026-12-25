import { LegalPage } from '../legal';
export const metadata={title:'Privacy Policy — Community App Store'};
export default function Page(){return <LegalPage title="Privacy Policy" updated="25 Dec 2026">
<p>Community App Store (AMITKODE) ma login karyaa vagar apps dekhaata nathi. Aa policy sachchai thi kahe chhe ke kayo data levay chhe ane kem.</p>
<h2>Kayu data levay chhe</h2>
<ul>
<li><b>Account:</b> Google login ke Email OTP thi email address ane display name (Supabase Auth dwara).</li>
<li><b>Profile:</b> tame muko e display name, developer name, bio, website, avatar.</li>
<li><b>Activity:</b> reviews, bug reports, reactions, saved/wishlist apps, follows, app reports, download count mate download event.</li>
<li><b>Developer upload:</b> APK file, icon, screenshots, package name, version, permissions, SHA-256 hash.</li>
</ul>
<h2>Kem vapray chhe</h2>
<ul><li>Login, app publish/download, review ane approval system chalavva mate.</li>
<li>Safety mate: manual review, malware/fake app reports, ban ane audit log.</li>
<li>Notifications: tamara app approve/reject thay, review ke bug aave tyare.</li></ul>
<h2>Third party</h2>
<p>Data Supabase (database/storage, Mumbai region) ane Vercel (website hosting) par process thay chhe. Ame tamaro data vechta nathi, ane ads mate share karta nathi. APK download GitHub ke Supabase Storage thi thai shake chhe.</p>
<h2>Safety sachchai</h2>
<p>Apps manual review pachhi publish thay chhe. Auto malware-scan haji nathi, etle ame &quot;100% safe&quot; keta nathi. App install karta pela permissions juo.</p>
<h2>Tamara hak</h2>
<p>Account ke data delete karavvo hoy, ke khoto data sudharvo hoy to <a href="mailto:amitkode.dev@gmail.com">amitkode.dev@gmail.com</a> par email karo. 7 divas ma javab aapsu.</p>
<h2>Balko</h2><p>Aa store 13 varsh thi nana balako mate nathi.</p>
</LegalPage>}
