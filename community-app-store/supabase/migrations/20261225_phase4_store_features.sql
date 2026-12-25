-- Community App Store — Phase 4 store/developer features (25 Dec 2026)
-- Login-gate A kept. SAFE TO RE-RUN. Drops no tables, deletes no data.
-- BACKUP FIRST: Dashboard > Database > Backups / export tables.
-- Run in: Supabase Dashboard > SQL Editor > New query > paste > Run.
-- Adds: app reports, follow developer, notifications, helpful votes,
-- review replies, changelog, developer-agreement acceptance.

alter table public.apps add column if not exists changelog text default '';
alter table public.profiles add column if not exists developer_agreement_at timestamptz;

-- 1. Report app ----------------------------------------------------------
create table if not exists public.app_reports (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('malware','fake','copyright','broken','inappropriate','other')),
  detail text default '',
  status text not null default 'open' check (status in ('open','reviewed','actioned','dismissed')),
  created_at timestamptz not null default now()
);
alter table public.app_reports enable row level security;
drop policy if exists "reports read own/admin" on public.app_reports;
create policy "reports read own/admin" on public.app_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
drop policy if exists "reports insert own" on public.app_reports;
create policy "reports insert own" on public.app_reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and exists (
    select 1 from public.apps a where a.id = app_id and a.status = 'approved'
      and a.owner_id is distinct from auth.uid()));
drop policy if exists "reports admin update" on public.app_reports;
create policy "reports admin update" on public.app_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.app_reports from anon;
grant select, insert, update on public.app_reports to authenticated;

create or replace function public.guard_app_report()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.app_reports
      where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Divas ma vadhare ma vadhare 5 reports';
  end if;
  if exists (select 1 from public.app_reports
             where reporter_id = new.reporter_id and app_id = new.app_id and status = 'open') then
    raise exception 'Aa app mate tamaro report haji open chhe';
  end if;
  return new;
end; $$;
drop trigger if exists app_reports_guard on public.app_reports;
create trigger app_reports_guard before insert on public.app_reports
  for each row execute function public.guard_app_report();

-- 3+ malware reports from different users -> security alert (Phase 3 table)
create or replace function public.alert_on_malware_reports()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int; app_name text;
begin
  if new.category = 'malware' then
    select count(distinct reporter_id) into n from public.app_reports
      where app_id = new.app_id and category = 'malware' and status = 'open';
    if n >= 3 then
      select name into app_name from public.apps where id = new.app_id;
      insert into public.security_alerts(severity,title,detail,app_id)
      values ('critical','3+ malware reports: '||coalesce(app_name,'app'),
              n||' judaa users e malware report karyo chhe', new.app_id);
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists app_reports_alert on public.app_reports;
create trigger app_reports_alert after insert on public.app_reports
  for each row execute function public.alert_on_malware_reports();

-- 2. Follow developer ----------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  developer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, developer_id),
  check (follower_id <> developer_id)
);
alter table public.follows enable row level security;
drop policy if exists "follows read" on public.follows;
create policy "follows read" on public.follows for select to authenticated using (true);
drop policy if exists "follows own write" on public.follows;
create policy "follows own write" on public.follows for all to authenticated
  using (follower_id = auth.uid()) with check (follower_id = auth.uid());
revoke all on public.follows from anon;
grant select, insert, delete on public.follows to authenticated;

-- 3. Notifications (trigger-written only) --------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text default '',
  app_id uuid references public.apps(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
drop policy if exists "notifications own read" on public.notifications;
create policy "notifications own read" on public.notifications for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "notifications own update" on public.notifications;
create policy "notifications own update" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- no insert policy => clients cannot forge notifications
revoke all on public.notifications from anon;
grant select, update on public.notifications to authenticated;

create or replace function public.notify_app_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null and new.status is distinct from old.status
     and new.status in ('approved','rejected','suspended') then
    insert into public.notifications(user_id,title,body,app_id)
    values (new.owner_id,
      case new.status when 'approved' then 'App live thai gayu 🎉'
                      when 'rejected' then 'App reject thayu'
                      else 'App suspend thayu' end,
      new.name || coalesce(' · '||nullif(new.rejection_reason,''),''), new.id);
  end if;
  return new;
end; $$;
drop trigger if exists apps_notify on public.apps;
create trigger apps_notify after update on public.apps
  for each row execute function public.notify_app_status();

create or replace function public.notify_owner_on_feedback()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid; app_name text;
begin
  select owner_id, name into owner, app_name from public.apps where id = new.app_id;
  if owner is not null and owner is distinct from new.user_id then
    insert into public.notifications(user_id,title,body,app_id)
    values (owner,
      case tg_table_name when 'reviews' then 'Navo review ⭐' else 'Navo bug report 🐛' end,
      coalesce(app_name,'App'), new.app_id);
  end if;
  return new;
end; $$;
drop trigger if exists reviews_notify on public.reviews;
create trigger reviews_notify after insert on public.reviews
  for each row execute function public.notify_owner_on_feedback();
drop trigger if exists bugs_notify on public.bug_reports;
create trigger bugs_notify after insert on public.bug_reports
  for each row execute function public.notify_owner_on_feedback();

-- 4. Helpful votes + review replies --------------------------------------
create table if not exists public.review_helpful (
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
alter table public.review_helpful enable row level security;
drop policy if exists "helpful read" on public.review_helpful;
create policy "helpful read" on public.review_helpful for select to authenticated using (true);
drop policy if exists "helpful own write" on public.review_helpful;
create policy "helpful own write" on public.review_helpful for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.review_helpful from anon;
grant select, insert, delete on public.review_helpful to authenticated;

create table if not exists public.review_replies (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  developer_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
alter table public.review_replies enable row level security;
drop policy if exists "replies read" on public.review_replies;
create policy "replies read" on public.review_replies for select to authenticated using (true);
drop policy if exists "replies owner insert" on public.review_replies;
create policy "replies owner insert" on public.review_replies for insert to authenticated
  with check (developer_id = auth.uid() and exists (
    select 1 from public.reviews r join public.apps a on a.id = r.app_id
    where r.id = review_id and a.owner_id = auth.uid()));
drop policy if exists "replies own delete" on public.review_replies;
create policy "replies own delete" on public.review_replies for delete to authenticated
  using (developer_id = auth.uid() or public.is_admin());
revoke all on public.review_replies from anon;
grant select, insert, delete on public.review_replies to authenticated;

select 'phase4_ok' as result,
  (select count(*) from information_schema.tables
    where table_schema='public' and table_name in
    ('app_reports','follows','notifications','review_helpful','review_replies')) as new_tables;
