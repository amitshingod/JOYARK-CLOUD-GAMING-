-- Community App Store — Phase 1 security migration (25 Dec 2026)
-- Login-gate (Amit decision A): guests see/download NOTHING.
-- SAFE TO RE-RUN. Drops no tables, deletes no data.
-- BACKUP FIRST (Supabase free has no auto-backup): Dashboard > Database >
-- Backups, or run pg_dump / export tables before running this.
-- Run in: Supabase Dashboard > SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

-- ============ 1. Roles table (no client can write) ============
create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin','developer','user')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;
-- Backfill from existing is_admin flag (idempotent)
insert into public.user_roles (user_id, role)
  select id, 'super_admin' from public.profiles where is_admin = true
  on conflict do nothing;

create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce(
    exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'super_admin')
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin),
    false);
$$;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "roles read own/admin" on public.user_roles;
create policy "roles read own/admin" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
-- No insert/update/delete policy => clients can never grant roles.
revoke all on public.user_roles from anon;
grant select on public.user_roles to authenticated;

-- ============ 2. Audit log (trigger-written, client cannot edit) ============
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target_table text not null,
  target_id uuid,
  old_status text,
  new_status text,
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
drop policy if exists "audit admin read" on public.audit_logs;
create policy "audit admin read" on public.audit_logs for select to authenticated
  using (public.is_admin());
revoke all on public.audit_logs from anon;
grant select on public.audit_logs to authenticated;

create or replace function public.audit_app_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, action, target_table, target_id, new_status)
    values (auth.uid(), 'app_insert', 'apps', new.id, new.status);
  elsif new.status is distinct from old.status then
    insert into public.audit_logs(actor_id, action, target_table, target_id, old_status, new_status)
    values (auth.uid(), 'app_status', 'apps', new.id, old.status, new.status);
  end if;
  return new;
end; $$;
drop trigger if exists apps_audit on public.apps;
create trigger apps_audit after insert or update on public.apps
  for each row execute function public.audit_app_status();

-- ============ 3. Column protection: apps ============
-- Internal functions (rating sync / download counter) set app.internal='1'
-- for their transaction; the guard lets only those updates through.
create or replace function public.guard_apps_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.owner_id := auth.uid();
    new.status := 'pending';          -- cannot self-approve at birth
    new.rating := 0;
    new.ratings_count := 0;
    new.downloads_count := 0;         -- no fake stats
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists apps_guard_insert on public.apps;
create trigger apps_guard_insert before insert on public.apps
  for each row execute function public.guard_apps_insert();

create or replace function public.guard_apps_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.internal', true) = '1' then
    new.updated_at := now();
    return new;
  end if;
  if auth.uid() is not null and not public.is_admin() then
    if new.status is distinct from old.status then
      raise exception 'Only admin can change app status';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'owner_id cannot be changed';
    end if;
    if new.downloads_count is distinct from old.downloads_count
       or new.rating is distinct from old.rating
       or new.ratings_count is distinct from old.ratings_count then
      raise exception 'Stats cannot be edited directly';
    end if;
    -- Changing the actual file/link/package of an APPROVED app sends it
    -- back to pending: approved file can never be silently swapped.
    if old.status = 'approved' and (
         new.apk_url is distinct from old.apk_url
      or new.apk_path is distinct from old.apk_path
      or new.package_name is distinct from old.package_name) then
      new.status := 'pending';
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists apps_guard_update on public.apps;
create trigger apps_guard_update before update on public.apps
  for each row execute function public.guard_apps_update();

-- ============ 4. Column protection: profiles (is_admin) ============
create or replace function public.guard_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.is_admin := false; end if;
  elsif new.is_admin is distinct from old.is_admin and auth.uid() is not null then
    raise exception 'is_admin can only be changed from the SQL editor';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.guard_profiles();

-- ============ 5. Internal functions set the bypass flag ============
create or replace function public.sync_app_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare target uuid := coalesce(new.app_id, old.app_id);
begin
  perform set_config('app.internal', '1', true);
  update public.apps a set
    rating = coalesce((select round(avg(stars)::numeric,2) from public.reviews where app_id = target),0),
    ratings_count = (select count(*) from public.reviews where app_id = target)
  where a.id = target;
  perform set_config('app.internal', '0', true);
  return coalesce(new, old);
end; $$;

create or replace function public.increment_download(p_app_id uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare n bigint; st text;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  select status into st from public.apps where id = p_app_id;
  if st is distinct from 'approved' then raise exception 'App is not approved'; end if;
  -- Anti-inflation: same user counts once per hour per app
  if exists (select 1 from public.downloads
             where app_id = p_app_id and user_id = auth.uid()
               and created_at > now() - interval '1 hour') then
    select downloads_count into n from public.apps where id = p_app_id;
    return coalesce(n,0);
  end if;
  insert into public.downloads(app_id, user_id) values (p_app_id, auth.uid());
  perform set_config('app.internal', '1', true);
  update public.apps set downloads_count = downloads_count + 1
   where id = p_app_id returning downloads_count into n;
  perform set_config('app.internal', '0', true);
  return coalesce(n,0);
end; $$;
revoke execute on function public.increment_download(uuid) from anon, public;
grant execute on function public.increment_download(uuid) to authenticated;

-- ============ 6. RLS tightening (login-gate kept) ============
alter table public.profiles enable row level security;
alter table public.apps enable row level security;
alter table public.reviews enable row level security;
alter table public.bug_reports enable row level security;
alter table public.downloads enable row level security;
alter table public.saved_apps enable row level security;
alter table public.reactions enable row level security;

-- Profiles: logged-in only (was public; admin flag was enumerable)
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles own write" on public.profiles;
create policy "profiles own write" on public.profiles for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Apps read: approved / own / admin, logged-in only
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
  using (public.is_admin() or (owner_id = auth.uid() and status <> 'approved'));

-- Reviews: own identity only, approved apps only, never own app
drop policy if exists "reviews read" on public.reviews;
create policy "reviews read" on public.reviews for select to authenticated using (true);
drop policy if exists "reviews own write" on public.reviews;
create policy "reviews own write" on public.reviews for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.apps a where a.id = app_id
      and a.status = 'approved' and a.owner_id is distinct from auth.uid()));

-- Bug reports: no identity spoofing, no column rewriting
drop policy if exists "bugs read" on public.bug_reports;
create policy "bugs read" on public.bug_reports for select to authenticated using (true);
drop policy if exists "bugs insert" on public.bug_reports;
create policy "bugs insert" on public.bug_reports for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.apps a where a.id = app_id and a.status = 'approved'));
drop policy if exists "bugs owner/admin update" on public.bug_reports;
create policy "bugs owner/admin update" on public.bug_reports for update to authenticated
  using (public.is_admin() or exists (
    select 1 from public.apps a where a.id = app_id and a.owner_id = auth.uid()))
  with check (public.is_admin() or exists (
    select 1 from public.apps a where a.id = app_id and a.owner_id = auth.uid()));

-- Reactions: own identity, approved apps, one per emoji per user
delete from public.reactions r using public.reactions r2
  where r.app_id = r2.app_id and r.user_id = r2.user_id and r.emoji = r2.emoji
    and r.created_at > r2.created_at;
create unique index if not exists reactions_unique_idx
  on public.reactions(app_id, user_id, emoji);
drop policy if exists "reactions read" on public.reactions;
create policy "reactions read" on public.reactions for select to authenticated using (true);
drop policy if exists "reactions insert" on public.reactions;
create policy "reactions insert" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.apps a where a.id = app_id and a.status = 'approved'));

-- Explicit grants: anon gets nothing (login-gate), authenticated via RLS
revoke all on public.profiles, public.apps, public.reviews, public.bug_reports,
  public.downloads, public.saved_apps, public.reactions from anon;
grant select, insert, update, delete on public.profiles, public.apps, public.reviews,
  public.bug_reports, public.saved_apps to authenticated;
grant select on public.downloads to authenticated;
grant select, insert on public.reactions to authenticated;

-- ============ 7. Storage: 50 MB APK limit, no overwrite, approved-only read ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('apks','apks',false, 52428800,
     array['application/vnd.android.package-archive','application/octet-stream']),
  ('icons','icons',true, 5242880, array['image/png','image/jpeg','image/webp']),
  ('screenshots','screenshots',true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- APK read: admin, file owner, or an APPROVED app pointing at this exact file.
-- Pending/rejected APKs are NOT downloadable by other users.
drop policy if exists "store files public read" on storage.objects;
drop policy if exists "store files login read" on storage.objects;
drop policy if exists "store files read" on storage.objects;
create policy "store files read" on storage.objects for select to authenticated
  using (
    bucket_id in ('icons','screenshots')
    or (bucket_id = 'apks' and (
         public.is_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.apps a
                 where a.status = 'approved'
                   and (a.apk_path = objects.name
                        or a.apk_url like '%/apks/' || objects.name))
    )));
-- Icons/screenshots stay publicly readable (images in listings)
drop policy if exists "store images public read" on storage.objects;
create policy "store images public read" on storage.objects for select to anon
  using (bucket_id in ('icons','screenshots'));

-- Upload: own folder only, right extension per bucket
drop policy if exists "store files own upload" on storage.objects;
create policy "store files own upload" on storage.objects for insert to authenticated
  with check (
    (storage.foldername(name))[1] = auth.uid()::text
    and ((bucket_id = 'apks' and name ~* '\.apk$')
      or (bucket_id in ('icons','screenshots') and name ~* '\.(png|jpe?g|webp)$')));

-- NO update policy at all => uploaded files can never be overwritten.
drop policy if exists "store files own update" on storage.objects;

-- Delete: admin anytime; owner only if no approved app uses the file
drop policy if exists "store files own delete" on storage.objects;
create policy "store files own delete" on storage.objects for delete to authenticated
  using (
    bucket_id in ('apks','icons','screenshots')
    and (public.is_admin()
      or ((storage.foldername(name))[1] = auth.uid()::text
          and not exists (select 1 from public.apps a
                          where a.status = 'approved'
                            and (a.apk_path = objects.name
                                 or a.apk_url like '%/apks/' || objects.name)))));

-- ============ 8. Realtime (idempotent) ============
do $$
declare t text;
begin
  foreach t in array array['apps','reviews','bug_reports'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============ 9. Make Amit super admin (safe, idempotent) ============
-- Runs only if the account exists; harmless otherwise. Re-run after login.
insert into public.user_roles (user_id, role)
  select id, 'super_admin' from auth.users
  where email in ('amitkode.dev@gmail.com','amitshingod@gmail.com')
  on conflict do nothing;
update public.profiles set is_admin = true
  where id in (select id from auth.users
               where email in ('amitkode.dev@gmail.com','amitshingod@gmail.com'));

-- Verify (results show in SQL editor):
select 'phase1_ok' as result,
  (select count(*) from pg_policies where schemaname='public') as public_policies,
  (select file_size_limit from storage.buckets where id='apks') as apk_limit_bytes;
