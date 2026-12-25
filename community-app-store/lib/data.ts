// Data types — Supabase is the only data source. No demo/seed fallback:
// if Supabase is not configured the UI says so instead of showing fake data.
export type AppItem = {
  id: string; name: string; developer: string; category: string;
  tagline: string; description: string; icon: string; color: string;
  rating: number; ratings: number; downloads: string; downloadsCount?: number;
  size: string; version: string; updated: string; tags: string[];
  apkUrl?: string; apkPath?: string; iconUrl?: string; screenshotUrls?: string[];
  packageName?: string; ownerId?: string; createdAt?: string;
  status: 'approved' | 'pending' | 'rejected' | 'suspended'; screenshots: string[];
  versionCode?: number; minSdk?: number; permissions?: string[]; highRisk?: string[];
  apkSha256?: string; certSha256?: string; scanStatus?: string; apkBucket?: string; featured?: boolean;
  changelog?: string; rejectionReason?: string;
};
export const fmtCount = (n?: number) =>
  n == null ? '0' : n >= 100000 ? (n / 100000).toFixed(1) + 'L'
  : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
export type Review = { id: string; appId: string; user: string; stars: number; text: string; date: string };
export type BugReport = { id: string; appId: string; title: string; detail: string; severity: string; status: string; date: string };

export const CATEGORIES = ['All','Music','Games','Tools','AI','Education','Social','Finance','Health'];
