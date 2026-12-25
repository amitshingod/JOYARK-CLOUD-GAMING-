-- Community App Store — Phase 3 Super Admin dashboard (25 Dec 2026)
-- Login-gate A kept. SAFE TO RE-RUN. Drops no tables, deletes no data.
-- BACKUP FIRST: Dashboard > Database > Backups / export tables.
-- Run in: Supabase Dashboard > SQL Editor > New query > paste > Run.
-- Adds: featured apps, rejection reason, user ban + verified developer,
-- platform settings (uploads / maintenance), security alerts, admin RPC.

-- 1. New columns ---------------------------------------------------------
alter table public.apps add column if not exists featured boolean not null default false;
alter table public.apps add column if not exists rejection_reason text default '';
alter table public.profiles add column if not exists is_banned boolean not null default false;
alter table public.profiles add column if not exists ban_reason text default '';
alter table public.profiles add column if not exists verified_developer boolean not null default false;

-- 2. Platform settings (single row, admin writes, logged-in reads) -------
create table if not exists public.platform_settings (
  id int primary key check (id = 1),
  uploads_enabled boolean not null default true,
  maintenance_mode boolean not null default false,
  require_google_registration boolean not null default false,
  categories text[] not null default array['Music','Games','Tools','AI','Education','Social','Finance','Health'],
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;
alter table public.platform_settings enable row level security;
drop policy if exists "settings read" on public.platform_settings;
create policy "settings read" on public.platform_settings for select to authenticated using (true);
drop policy if exists "settings admin write" on public.platform_settings;
create policy "settings admin write" on public.platform_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.platform_settings from anon;
grant select, insert, update on public.platform_settings to authenticated;

-- 3. Security alerts (trigger-written, admin read/review only) -----------
create table if not exists public.security_alerts (
  id uuid primary key default gen_random_uuid(),
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  title text not null,
  detail text default '',
  app_id uuid references public.apps(id) on delete set null,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.security_alerts enable row level security;
drop policy if exists "alerts admin read" on public.security_alerts;
create policy "alerts admin read" on public.security_alerts for select to authenticated
  using (public.is_admin());
drop policy if exists "alerts admin update" on public.security_alerts;
create policy "alerts admin update" on public.security_alerts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.security_alerts from anon;
grant select, update on public.security_alerts to authenticated;

create or replace function public.alert_on_app()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and coalesce(array_length(new.high_risk,1),0) > 0 then
    insert into public.security_alerts(severity,title,detail,app_id)
    values ('high','High-risk permissions: '||new.name,
            'Package '||coalesce(new.package_name,'—')||' · '||array_to_string(new.high_risk,', '), new.id);
  elsif tg_op = 'UPDATE' and new.scan_status is distinct from old.scan_status
        and new.scan_status in ('suspicious','malicious') then
    insert into public.security_alerts(severity,title,detail,app_id)
    values (case when new.scan_status='malicious' then 'critical' else 'high' end,
            'Scan '||new.scan_status||': '||new.name, coalesce(new.scan_note,''), new.id);
  elsif tg_op = 'UPDATE' and new.status='suspended' and old.status is distinct from 'suspended' then
    insert into public.security_alerts(severity,title,detail,app_id)
    values ('medium','App suspended: '||new.name, coalesce(new.rejection_reason,''), new.id);
  end if;
  return new;
end; $$;
drop trigger if exists apps_alert on public.apps;
create trigger apps_alert after insert or update on public.apps
  for each row execute function public.alert_on_app();

-- 4. Column protection: featured / ban / verified are admin-only ---------
create or replace function public.guard_apps_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.internal', true) = '1' then
    new.updated_at := now(); return new;
  end if;
  if new.status='approved' and new.scan_status='malicious' then
    raise exception 'Malicious app approve nahi thay';
  end if;
  if new.status='approved' and old.status is distinct from 'approved'
     and new.scan_status='suspicious' and coalesce(new.scan_note,'')='' then
    raise exception 'Suspicious app mate karan lakhvu jaruri chhe';
  end if;
  if auth.uid() is not null and not public.is_admin() then
    if new.status is distinct from old.status then
      raise exception 'Only admin can change app status'; end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'owner_id cannot be changed'; end if;
    if new.downloads_count is distinct from old.downloads_count
       or new.rating is distinct from old.rating
       or new.ratings_count is distinct from old.ratings_count then
      raise exception 'Stats cannot be edited directly'; end if;
    if new.scan_status is distinct from old.scan_status
       or new.scan_note is distinct from old.scan_note
       or new.cert_sha256 is distinct from old.cert_sha256
       or new.apk_sha256 is distinct from old.apk_sha256 then
      raise exception 'Scan fields fakt admin badli shake'; end if;
    if new.featured is distinct from old.featured then
      raise exception 'Featured fakt admin kari shake'; end if;
    if old.status='approved' and (
         new.apk_url is distinct from old.apk_url
      or new.apk_path is distinct from old.apk_path
      or new.package_name is distinct from old.package_name) then
      new.status := 'pending'; new.scan_status := 'scan_unavailable';
      new.featured := false;
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists apps_guard_update on public.apps;
create trigger apps_guard_update before update on public.apps
  for each row execute function public.guard_apps_update();

create or replace function public.guard_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.is_admin() then
      new.is_admin := false; new.is_banned := false; new.verified_developer := false;
    end if;
  elsif auth.uid() is not null and not public.is_admin() then
    if new.is_admin is distinct from old.is_admin
       or new.is_banned is distinct from old.is_banned
       or new.verified_developer is distinct from old.verified_developer then
      raise exception 'Admin fields fakt admin badli shake';
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.guard_profiles();

-- Admin can update any profile (ban / verified); owner keeps own write.
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 5. Enforcement: uploads off / banned user / banned developer hidden ----
create or replace function public.guard_apps_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare uploads_on boolean;
begin
  if auth.uid() is not null and not public.is_admin() then
    if exists (select 1 from public.profiles where id = auth.uid() and is_banned) then
      raise exception 'Tamaru account banned chhe';
    end if;
    select uploads_enabled into uploads_on from public.platform_settings where id = 1;
    if uploads_on is false then
      raise exception 'Uploads hamna bandh chhe, pachhi try karo';
    end if;
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.rating := 0; new.ratings_count := 0; new.downloads_count := 0;
    new.featured := false; new.rejection_reason := '';
    new.scan_status := 'scan_unavailable';
    new.scan_note := ''; new.scan_at := null;
    if coalesce(new.package_name,'') <> '' and exists (
      select 1 from public.apps a where lower(a.package_name)=lower(new.package_name)
        and a.status='approved' and a.owner_id is distinct from auth.uid()) then
      raise exception 'Aa package name bija developer nu chhe';
    end if;
    if coalesce(new.package_name,'') <> '' and new.version_code > 0 and exists (
      select 1 from public.apps a where lower(a.package_name)=lower(new.package_name)
        and a.status='approved' and a.owner_id = auth.uid()
        and a.version_code >= new.version_code) then
      raise exception 'Update mate version code vadharvo padshe';
    end if;
    if (select count(*) from public.apps where owner_id=auth.uid()
          and created_at > now() - interval '1 day') >= 3 then
      raise exception 'Divas ma vadhare ma vadhare 3 submissions';
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists apps_guard_insert on public.apps;
create trigger apps_guard_insert before insert on public.apps
  for each row execute function public.guard_apps_insert();

-- Banned developer's approved apps disappear for everyone except admin/owner.
drop policy if exists "apps login read approved" on public.apps;
create policy "apps login read approved" on public.apps for select to authenticated
  using (public.is_admin() or owner_id = auth.uid()
    or (status = 'approved' and not exists (
      select 1 from public.profiles p where p.id = apps.owner_id and p.is_banned)));

-- 6. Audit: ban / verified / featured changes -----------------------------
create or replace function public.audit_profile_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_banned is distinct from old.is_banned then
    insert into public.audit_logs(actor_id,action,target_table,target_id,old_status,new_status)
    values (auth.uid(),'user_ban','profiles',new.id,old.is_banned::text,new.is_banned::text);
  end if;
  if new.verified_developer is distinct from old.verified_developer then
    insert into public.audit_logs(actor_id,action,target_table,target_id,old_status,new_status)
    values (auth.uid(),'user_verified','profiles',new.id,old.verified_developer::text,new.verified_developer::text);
  end if;
  return new;
end; $$;
drop trigger if exists profiles_audit on public.profiles;
create trigger profiles_audit after update on public.profiles
  for each row execute function public.audit_profile_admin();

-- 7. Admin overview RPC (counts; raises for non-admin) --------------------
create or replace function public.admin_overview()
returns jsonb language plpgsql security definer set search_path = public stable as $$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'developers', (select count(distinct owner_id) from public.apps where owner_id is not null),
    'approved', (select count(*) from public.apps where status='approved'),
    'pending', (select count(*) from public.apps where status='pending'),
    'rejected', (select count(*) from public.apps where status='rejected'),
    'suspended', (select count(*) from public.apps where status='suspended'),
    'suspicious', (select count(*) from public.apps where scan_status='suspicious'),
    'malicious', (select count(*) from public.apps where scan_status='malicious'),
    'downloads', (select coalesce(sum(downloads_count),0) from public.apps),
    'reviews', (select count(*) from public.reviews),
    'bugs_open', (select count(*) from public.bug_reports where status='Open'),
    'alerts_unreviewed', (select count(*) from public.security_alerts where not reviewed),
    'apk_bytes', (select coalesce(sum(apk_size_bytes),0) from public.apps)
  );
end; $$;
revoke execute on function public.admin_overview() from anon, public;
grant execute on function public.admin_overview() to authenticated;

select 'phase3_ok' as result,
  (select count(*) from public.platform_settings) as settings_rows,
  (select uploads_enabled from public.platform_settings where id=1) as uploads_enabled;
