-- Fix seed app icons + ensure approved apps visible to logged-in (owner null ok)
update public.apps set icon_url='https://community-app-store-amitshingods-projects.vercel.app/icons/8d-audio-engine.svg' where name ilike '%8D Audio%';
update public.apps set icon_url='https://community-app-store-amitshingods-projects.vercel.app/icons/island-survival.svg' where name ilike '%Island Survival%';
update public.apps set icon_url='https://community-app-store-amitshingods-projects.vercel.app/icons/ai-audio-studio.svg' where name ilike '%AI Audio%';
drop policy if exists "apps login read approved" on public.apps;
create policy "apps login read approved" on public.apps for select to authenticated
  using (public.is_admin() or owner_id = auth.uid()
    or (status='approved' and (owner_id is null or not exists (select 1 from public.profiles p where p.id=apps.owner_id and p.is_banned))));
select 'icons_ok' as result, count(*) filter (where status='approved') as approved, count(*) filter (where icon_url<>'') as with_icon from public.apps;
