import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Supabase project: community-app-store (Mumbai / ap-south-1)
// URL is public; the anon/publishable key must come from env (Vercel > Settings > Env).
// Never put a service-role key here.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://luvjvhemkzbqyrpjkqpa.supabase.co';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}
