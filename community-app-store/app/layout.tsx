import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Community App Store — AMITKODE', description: 'Developers upload apps, community downloads, tests, reviews and reports bugs. Phone thi j badhu.', icons: { icon: '/logo.jpg', apple: '/logo.jpg' } };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#050505' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
