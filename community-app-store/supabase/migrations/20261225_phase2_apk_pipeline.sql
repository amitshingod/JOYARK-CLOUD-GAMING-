-- Community App Store — Phase 2 APK pipeline (25 Dec 2026)
-- Login-gate A kept. SAFE TO RE-RUN. Drops no tables, deletes no data.
-- BACKUP FIRST: Dashboard > Database > Backups / export tables.
-- Run in: Supabase Dashboard > SQL Editor > New query > paste > Run.
-- Honest scanning: no scanner is connected, so every submission is
-- scan_status='scan_unavailable' = manual admin review. Never "clean".

-- 1. APK inspection columns (browser-parsed, admin-verified)
alter table public.apps add column if not exists version_code bigint default 0;
alter table public.apps add column if not exists min_sdk int default 0;
alter table public.apps add column if not exists target_sdk int default 0;
alter table public.apps add column if not exists permissions text[] default '{}';
alter table public.apps add column if not exists high_risk text[] default '{}';
alter table public.apps add column if not exists risk_explanation text default '';
alter table public.apps add column if not exists apk_sha256 text default '';
alter table public.apps add column if not exists cert_sha256 text default '';
alter table public.apps add column if not exists apk_size_bytes bigint default 0;
alter table public.apps add column if not exists apk_bucket text default 'apks';
alter table public.apps add column if not exists scan_status text not null default 'scan_unavailable'
  check (scan_status in ('pending_scan','scanning','clean_review_required','suspicious',
                         'malicious','scan_failed','scan_unavailable'));
alter table public.apps add column if not exists scan_note text default '';
alter table public.apps add column if not exists scan_at timestamptz;

-- 2. Status flow: add suspended (takedown) alongside existing values
alter table public.apps drop constraint if exists apps_status_check;
alter table public.apps add constraint apps_status_check
  check (status in ('pending','approved','rejected','suspended'));

-- 3. Package ownership: one APPROVED app per package name
create unique index if not exists apps_approved_package_unique
  on public.apps (lower(package_name))
  where status='approved' and package_name <> '';

-- 4. Submission guard: force honest scan state, package clash, rate limit
create or replace function public.guard_apps_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.rating := 0; new.ratings_count := 0; new.downloads_count := 0;
    new.scan_status := 'scan_unavailable';  -- client can never claim clean
    new.scan_note := ''; new.scan_at := null;
    if coalesce(new.package_name,'') <> '' and exists (
      select 1 from public.apps a where lower(a.package_name)=lower(new.package_name)
        and a.status='approved' and a.owner_id is distinct from auth.uid()) then
      raise exception 'Aa package name bija developer nu chhe';
    end if;
    -- update of own approved app must raise version_code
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

-- 5. Update guard: scan fields admin-only; malicious never approvable;
--    suspicious needs a written reason; file swap re-pends (Phase 1 kept)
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
    if old.status='approved' and (
         new.apk_url is distinct from old.apk_url
      or new.apk_path is distinct from old.apk_path
      or new.package_name is distinct from old.package_name) then
      new.status := 'pending'; new.scan_status := 'scan_unavailable';
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists apps_guard_update on public.apps;
create trigger apps_guard_update before update on public.apps
  for each row execute function public.guard_apps_update();

-- 6. Quarantine bucket: new APKs land here, private, 50 MB, no overwrite.
--    Readable only by admin / owner / APPROVED app's exact file, so an
--    approved app downloads from quarantine and pending ones never leak.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('quarantine','quarantine',false, 52428800,
     array['application/vnd.android.package-archive','application/octet-stream'])
on conflict (id) do update set public=false,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "quarantine read" on storage.objects;
create policy "quarantine read" on storage.objects for select to authenticated
  using (bucket_id='quarantine' and (
       public.is_admin()
    or (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.apps a where a.status='approved'
                 and a.apk_bucket='quarantine' and a.apk_path=objects.name)));
drop policy if exists "quarantine upload" on storage.objects;
create policy "quarantine upload" on storage.objects for insert to authenticated
  with check (bucket_id='quarantine'
    and (storage.foldername(name))[1] = auth.uid()::text
    and name ~* '\.apk$');
-- no update policy => overwrite impossible; delete: admin, or owner when
-- no approved app uses the file
drop policy if exists "quarantine delete" on storage.objects;
create policy "quarantine delete" on storage.objects for delete to authenticated
  using (bucket_id='quarantine' and (public.is_admin()
    or ((storage.foldername(name))[1] = auth.uid()::text
        and not exists (select 1 from public.apps a where a.status='approved'
                          and a.apk_bucket='quarantine' and a.apk_path=objects.name))));

select 'phase2_ok' as result,
  (select count(*) from information_schema.columns
    where table_schema='public' and table_name='apps' and column_name='scan_status') as scan_col,
  (select file_size_limit from storage.buckets where id='quarantine') as quarantine_limit;
