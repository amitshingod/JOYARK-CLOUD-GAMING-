-- Community App Store — re-seed complete/working apps only (25 Dec 2026)
-- DB had apps_total=0. Amit rule: only working/complete apps.
-- Seeded: 8D Audio Engine, Island Survival. NOT seeded: AI Audio Studio
-- (AI backend offline / incomplete).
-- SAFE TO RE-RUN: upserts by name, drops nothing, deletes nothing.
-- Run in: Supabase Dashboard > SQL Editor > New query > paste > Run.

-- Ensure owner profile exists if the account exists (owner_id -> profiles)
insert into public.profiles (id, display_name, developer_name, is_admin)
select id, 'AMITKODE', 'AMITKODE', true
from auth.users where email = 'amitkode.dev@gmail.com'
on conflict (id) do nothing;

insert into public.apps
  (name, developer, category, tagline, description, icon, icon_url, color,
   version, size, package_name, apk_url, apk_path, tags, status, screenshots, owner_id)
select s.name, s.developer, s.category, s.tagline, s.description, s.icon,
       s.icon_url, s.color, s.version, s.size, s.package_name, s.apk_url, '',
       s.tags, 'approved', s.screenshots,
       (select id from auth.users where email = 'amitkode.dev@gmail.com')
from (values
 ('8D Audio Engine','AMITKODE','Music',
  'Koi pan music ne 8D spatial sound ma fervi do',
  'Real-time 360° spatial audio ane left-to-right panning. Bluetooth headphones ma 8D effect. Local file mode pan chhe.',
  '🎧','/icons/8d-audio-engine.svg','#2EE59D','1.1','0.7 MB',
  'com.amit.audio8d','https://8d-audio-engine.vercel.app',
  array['8D','Spatial','Bluetooth'],array['360° Mode','Left-Right','Live Status']),
 ('Island Survival','AMITKODE','Games',
  'First-person island survival, volcano sathe',
  'Nana island par survival: zaad kaapo, patthar todo, coconut khaav, campfire, day-night cycle, swimming.',
  '🏝️','/icons/island-survival.svg','#38BDF8','2.0','Web',
  '','https://island-survival-gamma.vercel.app',
  array['Survival','3D','Godot'],array['Volcano','Hotbar','Night'])
) as s(name,developer,category,tagline,description,icon,icon_url,color,
       version,size,package_name,apk_url,tags,screenshots)
where not exists (select 1 from public.apps a where a.name = s.name);

-- If rows already exist (any status), restore them to approved + correct icon/link/owner
update public.apps a set
  status = 'approved',
  icon_url = case a.name
    when '8D Audio Engine' then '/icons/8d-audio-engine.svg'
    when 'Island Survival' then '/icons/island-survival.svg'
    else a.icon_url end,
  apk_url = case a.name
    when '8D Audio Engine' then 'https://8d-audio-engine.vercel.app'
    when 'Island Survival' then 'https://island-survival-gamma.vercel.app'
    else a.apk_url end,
  owner_id = coalesce(a.owner_id,
    (select id from auth.users where email = 'amitkode.dev@gmail.com')),
  updated_at = now()
where a.name in ('8D Audio Engine','Island Survival');

select 'reseed_ok' as result,
  count(*) as apps_total,
  count(*) filter (where status='approved') as approved,
  count(*) filter (where name='AI Audio Studio') as ai_audio_studio_rows
from public.apps;
