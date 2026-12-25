-- Community App Store (AMITKODE) — Supabase schema
-- Run this ONCE in Supabase Dashboard > SQL Editor > New query > Run.
-- Project: community-app-store (ref luvjvhemkzbqyrpjkqpa, Mumbai)
-- Free tier only. FRESH INSTALL: run this file, THEN run
-- supabase/migrations/20261225_phase1_security.sql (security hardening).
-- Existing project: run ONLY the migration file.

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  developer_name text default '',
  bio text default '',
  website text default '',
  avatar_url text default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.apps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  developer text not null default '',
  category text not null default 'Tools',
  tagline text not null default '',
  description text not null default '',
  icon text not null default '📱',
  icon_url text default '',
  color text not null default '#2EE59D',
  version text not null default '1.0',
  size text not null default '',
  package_name text default '',
  apk_url text default '',
  apk_path text default '',
  screenshots text[] not null default '{}',
  screenshot_urls text[] not null default '{}',
  tags text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  downloads_count bigint not null default 0,
  rating numeric(3,2) not null default 0,
  ratings_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  user_name text not null default 'Guest',
  stars int not null check (stars between 1 and 5),
  text text not null default '',
  created_at timestamptz not null default now(),
  unique (app_id, user_id)
);

create table if not exists public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  title text not null,
  detail text not null default '',
  severity text not null default 'Medium' check (severity in ('Low','Medium','High')),
  status text not null default 'Open' check (status in ('Open','Fixed','Closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_apps (
  user_id uuid not null references public.profiles(id) on delete cascade,
  app_id uuid not null references public.apps(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, app_id)
);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  emoji text not null,
  created_at timestamptz not null default now()
);

create index if not exists apps_status_created_idx on public.apps(status, created_at desc);
create index if not exists apps_category_idx on public.apps(category);
create index if not exists reviews_app_idx on public.reviews(app_id, created_at desc);
create index if not exists bugs_app_idx on public.bug_reports(app_id, created_at desc);

-- ---------- Helper: admin check (security definer avoids RLS recursion) ----------
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- ---------- Auto-create profile on signup ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email,''),'@',1)),
          coalesce(new.raw_user_meta_data->>'avatar_url',''))
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Download counter RPC (anyone, incl. guests) ----------
create or replace function public.increment_download(p_app_id uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  insert into public.downloads(app_id, user_id) values (p_app_id, auth.uid());
  update public.apps set downloads_count = downloads_count + 1, updated_at = now()
   where id = p_app_id returning downloads_count into n;
  return coalesce(n,0);
end; $$;
revoke execute on function public.increment_download(uuid) from anon;
grant execute on function public.increment_download(uuid) to authenticated;

-- ---------- Keep app rating in sync with reviews ----------
create or replace function public.sync_app_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare target uuid := coalesce(new.app_id, old.app_id);
begin
  update public.apps a set
    rating = coalesce((select round(avg(stars)::numeric,2) from public.reviews where app_id = target),0),
    ratings_count = (select count(*) from public.reviews where app_id = target),
    updated_at = now()
  where a.id = target;
  return coalesce(new, old);
end; $$;
drop trigger if exists reviews_sync_rating on public.reviews;
create trigger reviews_sync_rating after insert or update or delete on public.reviews
  for each row execute function public.sync_app_rating();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.apps enable row level security;
alter table public.reviews enable row level security;
alter table public.bug_reports enable row level security;
alter table public.downloads enable row level security;
alter table public.saved_apps enable row level security;
alter table public.reactions enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (true);
drop policy if exists "profiles own write" on public.profiles;
create policy "profiles own write" on public.profiles for all
  using (auth.uid() = id) with check (auth.uid() = id and is_admin = coalesce((select is_admin from public.profiles where id = auth.uid()), false));

-- LOGIN GATE (Amit, 25 Dec 2026): apps fakt login pachhi j dekhaay.
drop policy if exists "apps public read approved" on public.apps;
drop policy if exists "apps login read approved" on public.apps;
create policy "apps login read approved" on public.apps for select to authenticated
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
drop policy if exists "apps owner insert" on public.apps;
create policy "apps owner insert" on public.apps for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending');
drop policy if exists "apps owner update" on public.apps;
create policy "apps owner update" on public.apps for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
drop policy if exists "apps owner delete" on public.apps;
create policy "apps owner delete" on public.apps for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "reviews read" on public.reviews;
create policy "reviews read" on public.reviews for select to authenticated using (true);
drop policy if exists "reviews own write" on public.reviews;
create policy "reviews own write" on public.reviews for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "bugs read" on public.bug_reports;
create policy "bugs read" on public.bug_reports for select to authenticated using (true);
drop policy if exists "bugs insert" on public.bug_reports;
create policy "bugs insert" on public.bug_reports for insert to authenticated with check (true);
drop policy if exists "bugs owner/admin update" on public.bug_reports;
create policy "bugs owner/admin update" on public.bug_reports for update to authenticated
  using (user_id = auth.uid() or public.is_admin() or exists(select 1 from public.apps a where a.id = app_id and a.owner_id = auth.uid()))
  with check (true);

drop policy if exists "downloads read own/admin" on public.downloads;
create policy "downloads read own/admin" on public.downloads for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "saved own" on public.saved_apps;
create policy "saved own" on public.saved_apps for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "reactions read" on public.reactions;
create policy "reactions read" on public.reactions for select to authenticated using (true);
drop policy if exists "reactions insert" on public.reactions;
create policy "reactions insert" on public.reactions for insert to authenticated with check (true);

-- ---------- Storage: apks PRIVATE (signed URL, login pachhi j), icons/screenshots public ----------
insert into storage.buckets (id, name, public) values
  ('apks','apks',false), ('icons','icons',true), ('screenshots','screenshots',true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "store files public read" on storage.objects;
drop policy if exists "store files login read" on storage.objects;
create policy "store files login read" on storage.objects for select
  using ((bucket_id = 'apks' and auth.role() = 'authenticated')
         or bucket_id in ('icons','screenshots'));
drop policy if exists "store files own upload" on storage.objects;
create policy "store files own upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('apks','icons','screenshots')
              and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store files own update" on storage.objects;
create policy "store files own update" on storage.objects for update to authenticated
  using (bucket_id in ('apks','icons','screenshots') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store files own delete" on storage.objects;
create policy "store files own delete" on storage.objects for delete to authenticated
  using (bucket_id in ('apks','icons','screenshots')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- Realtime ----------
alter publication supabase_realtime add table public.apps;
alter publication supabase_realtime add table public.reviews;
alter publication supabase_realtime add table public.bug_reports;

-- ---------- Seed Amit's real apps (approved) ----------
insert into public.apps (name, developer, category, tagline, description, icon, color, version, size, apk_url, tags, status, screenshots)
select * from (values
 ('8D Audio Engine','AMITKODE','Music','Koi pan music ne 8D spatial sound ma fervi do',
  'Real-time 360° spatial audio ane left-to-right panning. Bluetooth headphones ma 8D effect. Local file mode pan chhe.',
  '🎧','#2EE59D','1.1','0.7 MB','https://8d-audio-engine.vercel.app',array['8D','Spatial','Bluetooth'],'approved',array['360° Mode','Left-Right','Live Status']),
 ('Island Survival','AMITKODE','Games','First-person island survival, volcano sathe',
  'Nana island par survival: zaad kaapo, patthar todo, coconut khaav, campfire, day-night cycle, swimming.',
  '🏝️','#38BDF8','2.0','Web','https://island-survival-gamma.vercel.app',array['Survival','3D','Godot'],'approved',array['Volcano','Hotbar','Night']),
 ('AI Audio Studio','AMITKODE','AI','AI stem separation + multitrack remix',
  'Demucs thi vocals/music alag karo, multitrack editor, 8D audio, effects ane export. Login vagar, free.',
  '🎚️','#A78BFA','1.0','Web','https://ai-audio-studio-amitshingods-projects.vercel.app',array['AI','Demucs','Remix'],'approved',array['Stems','Editor','Export'])
) as seed(name,developer,category,tagline,description,icon,color,version,size,apk_url,tags,status,screenshots)
where not exists (select 1 from public.apps a where a.name = seed.name);

-- ---------- Make Amit admin (run AFTER first login with amitkode.dev@gmail.com) ----------
-- update public.profiles set is_admin = true
--  where id = (select id from auth.users where email = 'amitkode.dev@gmail.com');
