-- =====================================================================
-- ContingentOS · Supabase schema + Row Level Security
-- Run once in: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- core tables ----------
create table if not exists clubs (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  color text not null default '#ff6a00',
  coordinator_id uuid
);

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  email text,
  phone text,
  role text not null default 'participant' check (role in ('host','poc','club_coordinator','participant')),
  club_id uuid references clubs(id) on delete set null,
  perms text[] not null default '{}',
  bus text,
  claimed boolean not null default false,
  avatar_hue int not null default 260,
  created_at timestamptz not null default now()
);
alter table clubs add constraint clubs_coord_fk foreign key (coordinator_id) references profiles(id) on delete set null;

create table if not exists invites (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique not null references profiles(id) on delete cascade,
  code text unique not null
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'General',
  club_id uuid references clubs(id) on delete set null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  reporting_time timestamptz not null,
  venue text not null default '',
  city text not null default 'Mandi',
  coordinator text not null default '',
  instructions text not null default ''
);
create table if not exists event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  unique (event_id, user_id)
);

create table if not exists att_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_id uuid references events(id) on delete set null,
  scope text not null default 'all' check (scope in ('all','club')),
  club_id uuid references clubs(id) on delete set null,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  code text unique not null,
  expires_at timestamptz,
  open boolean not null default true
);
create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references att_sessions(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  status text not null check (status in ('present','absent','excused')),
  method text not null default 'manual' check (method in ('manual','qr')),
  marked_by uuid references profiles(id),
  marked_at timestamptz not null default now(),
  unique (session_id, user_id)
);

create table if not exists meeting_points (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  lat double precision not null,
  lng double precision not null,
  city text not null default '',
  deadline timestamptz,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
-- live locations: id = profile id. A row exists ONLY while the member opted in; it self-expires.
create table if not exists locations (
  id uuid primary key references profiles(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists sos_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  resolved boolean not null default false
);

create table if not exists travel_legs (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  mode text not null default 'train' check (mode in ('train','bus','flight')),
  number text not null default '',
  origin text not null,
  destination text not null,
  departure timestamptz not null,
  arrival timestamptz not null,
  group_name text,
  status text not null default 'scheduled' check (status in ('scheduled','boarding','departed','arrived','delayed'))
);
create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  leg_id uuid not null references travel_legs(id) on delete cascade,
  pnr text not null default '',
  coach text not null default '',
  seat text not null default '',
  file_path text
);

create table if not exists contentions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references profiles(id),
  target_iit text not null,
  event_name text not null,
  description text not null,
  occurred_at timestamptz not null,
  location text not null default '',
  witness text not null default '',
  status text not null default 'submitted' check (status in ('submitted','under_review','verified','escalated','rejected','closed')),
  review_note text not null default '',
  evidence jsonb not null default '[]',
  history jsonb not null default '[]',
  integrity_hash text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  club_id uuid references clubs(id) on delete set null,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists lost_found (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lost','found')),
  title text not null,
  description text not null default '',
  location text not null default '',
  photo_path text,
  reported_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  resolved boolean not null default false
);
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- helper functions (SECURITY DEFINER avoids RLS recursion) ----------
create or replace function public.me() returns uuid language sql stable security definer set search_path = public as
$$ select id from profiles where auth_id = auth.uid() $$;

create or replace function public.my_role() returns text language sql stable security definer set search_path = public as
$$ select role from profiles where auth_id = auth.uid() $$;

create or replace function public.my_club() returns uuid language sql stable security definer set search_path = public as
$$ select club_id from profiles where auth_id = auth.uid() $$;

create or replace function public.is_host() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'host' from profiles where auth_id = auth.uid()), false) $$;

create or replace function public.has_perm(p text) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'host' or p = any(perms) from profiles where auth_id = auth.uid()), false) $$;

create or replace function public.registered() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from profiles where auth_id = auth.uid() and claimed) $$;

-- ---------- RPCs ----------
-- Claim an invite: requires login (email OTP) + invite code + (if roster has an email) matching email.
create or replace function public.claim_invite(p_code text) returns profiles
language plpgsql security definer set search_path = public as $$
declare v_inv invites; v_p profiles;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into v_inv from invites where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Invalid invite code'; end if;
  select * into v_p from profiles where id = v_inv.profile_id;
  if v_p.claimed then raise exception 'This invite was already used'; end if;
  if v_p.email is not null and lower(v_p.email) <> lower(coalesce(auth.jwt() ->> 'email','')) then
    raise exception 'Your login email does not match the roster email for this invite';
  end if;
  update profiles set auth_id = auth.uid(), claimed = true where id = v_p.id returning * into v_p;
  insert into audit_logs(actor_id, action, detail) values (v_p.id, 'invite.claim', v_p.name);
  return v_p;
end $$;

-- Server-side validated QR / code check-in.
create or replace function public.check_in(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare s att_sessions; m profiles;
begin
  select * into m from profiles where auth_id = auth.uid() and claimed;
  if not found then raise exception 'Not registered'; end if;
  select * into s from att_sessions where code = upper(trim(p_code));
  if not found then raise exception 'Invalid code'; end if;
  if not s.open then raise exception 'This attendance session is closed'; end if;
  if s.expires_at is not null and s.expires_at < now() then raise exception 'Code expired — ask your POC for a fresh QR'; end if;
  if s.scope = 'club' and s.club_id is distinct from m.club_id then raise exception 'This session is for another club'; end if;
  insert into attendance(session_id, user_id, status, method, marked_by)
  values (s.id, m.id, 'present', 'qr', m.id)
  on conflict (session_id, user_id) do update set status = 'present', method = 'qr', marked_at = now();
end $$;

-- Host-only bulk import. rows: [{name,email,phone,club,bus}] → returns [{name,code}]
create or replace function public.import_roster(rows jsonb) returns table(name text, code text)
language plpgsql security definer set search_path = public, extensions as $$
declare r jsonb; v_id uuid; v_code text; v_club uuid;
begin
  if not public.has_perm('people') then raise exception 'Not allowed'; end if;
  for r in select * from jsonb_array_elements(rows) loop
    select id into v_club from clubs where lower(clubs.name) = lower(coalesce(r ->> 'club',''));
    insert into profiles(name, email, phone, club_id, bus, avatar_hue)
    values (r ->> 'name', nullif(r ->> 'email',''), nullif(r ->> 'phone',''), v_club, nullif(r ->> 'bus',''), (random()*360)::int)
    returning id into v_id;
    v_code := 'ITD-' || upper(substr(encode(gen_random_bytes(4),'hex'),1,6));
    insert into invites(profile_id, code) values (v_id, v_code);
    name := r ->> 'name'; code := v_code; return next;
  end loop;
  insert into audit_logs(actor_id, action, detail) values (public.me(), 'roster.import', jsonb_array_length(rows) || ' members');
end $$;

-- Purge expired location rows (privacy). Schedule with pg_cron or call from an Edge Function.
create or replace function public.purge_expired_locations() returns void language sql security definer set search_path = public as
$$ delete from locations where expires_at < now() $$;

-- ---------- column guards ----------
-- RLS decides which rows someone may write; these triggers decide which fields.
-- SECURITY DEFINER RPCs and the SQL editor run as another role and are trusted.
create or replace function public.guard_profile() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated','anon') and not public.is_host() then
    if tg_op = 'INSERT' then
      if new.role <> 'participant' or new.perms <> '{}' or new.auth_id is not null or new.claimed then
        raise exception 'Only the host can assign roles, permissions or logins';
      end if;
    elsif tg_op = 'DELETE' then
      if old.role <> 'participant' then raise exception 'Only the host can remove a staff member'; end if;
    elsif new.role is distinct from old.role or new.perms is distinct from old.perms
       or new.auth_id is distinct from old.auth_id or new.claimed is distinct from old.claimed then
      raise exception 'Only the host can change roles, permissions or logins';
    elsif old.role <> 'participant' and new.email is distinct from old.email then
      raise exception 'Only the host can change the email of a staff member';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger profiles_guard before insert or update or delete on profiles
  for each row execute function public.guard_profile();

-- A filed contention keeps its original text and evidence; history can only grow.
create or replace function public.guard_contention() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated','anon') then
    if row(new.submitted_by, new.target_iit, new.event_name, new.description, new.occurred_at, new.location, new.witness, new.evidence, new.integrity_hash, new.created_at)
       is distinct from
       row(old.submitted_by, old.target_iit, old.event_name, old.description, old.occurred_at, old.location, old.witness, old.evidence, old.integrity_hash, old.created_at) then
      raise exception 'A filed contention cannot be rewritten; add a review note instead';
    end if;
    if (select coalesce(jsonb_agg(h.entry order by h.i), '[]') from jsonb_array_elements(new.history) with ordinality as h(entry, i)
        where h.i <= jsonb_array_length(old.history)) <> old.history then
      raise exception 'Contention history can only be added to';
    end if;
  end if;
  return new;
end $$;
create trigger contentions_guard before update on contentions
  for each row execute function public.guard_contention();

-- ---------- Row Level Security ----------
do $$ declare t text; begin
  foreach t in array array['clubs','profiles','invites','events','event_participants','att_sessions','attendance','meeting_points','locations','sos_alerts','travel_legs','tickets','contentions','announcements','lost_found','audit_logs']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- clubs / events / event_participants / meeting_points / travel_legs / announcements: readable by every registered member
create policy clubs_read on clubs for select using (registered());
create policy clubs_write on clubs for all using (is_host()) with check (is_host());

create policy profiles_read on profiles for select using (auth_id = auth.uid() or registered());
create policy profiles_write on profiles for all using (has_perm('people')) with check (has_perm('people'));

create policy invites_host on invites for all using (has_perm('people')) with check (has_perm('people'));

create policy events_read on events for select using (registered());
create policy events_write on events for all using (has_perm('events')) with check (has_perm('events'));
create policy ep_read on event_participants for select using (registered());
create policy ep_write on event_participants for all using (has_perm('events')) with check (has_perm('events'));

create policy meet_read on meeting_points for select using (registered());
create policy meet_write on meeting_points for all using (has_perm('meeting_points')) with check (has_perm('meeting_points'));

create policy legs_read on travel_legs for select using (registered());
create policy legs_write on travel_legs for all using (has_perm('travel')) with check (has_perm('travel'));

create policy ann_read on announcements for select using (registered() and (club_id is null or club_id = my_club() or my_role() <> 'participant'));
create policy ann_write on announcements for all using (has_perm('announce')) with check (has_perm('announce'));
-- publishing a common point also posts an urgent notice to everyone
create policy ann_meet_insert on announcements for insert
  with check (has_perm('meeting_points') and created_by = me() and priority = 'urgent' and club_id is null);

-- attendance sessions: readable by members (needed for personal history); only staff create/modify.
-- NOTE: `code` is readable through the API by signed-in members. For stricter anti-proxy-attendance, move
-- codes into a staff-only table (see README → Hardening). check_in() always validates server-side.
create policy sess_read on att_sessions for select using (registered());
create policy sess_write on att_sessions for all
  using (has_perm('attendance') and (is_host() or scope = 'club' and club_id = my_club() or my_role() = 'poc'))
  with check (has_perm('attendance') and (is_host() or scope = 'club' and club_id = my_club() or my_role() = 'poc'));

create policy att_read on attendance for select using (
  user_id = me() or is_host() or has_perm('attendance') and (my_role() = 'poc' or user_id in (select id from profiles where club_id = my_club())));
create policy att_write on attendance for all
  using (is_host() or has_perm('attendance') and (my_role() = 'poc' or user_id in (select id from profiles where club_id = my_club())))
  with check (is_host() or has_perm('attendance') and (my_role() = 'poc' or user_id in (select id from profiles where club_id = my_club())));

-- tickets: own ticket, or travel permission
create policy tix_read on tickets for select using (user_id = me() or has_perm('travel'));
create policy tix_write on tickets for all using (has_perm('travel')) with check (has_perm('travel'));

-- locations: visible to registered members only while unexpired; each member controls only their own row
create policy loc_read on locations for select using (registered() and expires_at > now());
create policy loc_write on locations for all using (id = me()) with check (id = me());

create policy sos_read on sos_alerts for select using (user_id = me() or has_perm('contentions') or is_host());
create policy sos_insert on sos_alerts for insert with check (user_id = me());
create policy sos_update on sos_alerts for update using (is_host() or has_perm('contentions'));

-- contentions: reporter sees own; reviewers see all; originals are append-only (participants cannot update)
create policy cont_read on contentions for select using (submitted_by = me() or has_perm('contentions'));
create policy cont_insert on contentions for insert with check (submitted_by = me() and status = 'submitted');
create policy cont_review on contentions for update using (has_perm('contentions')) with check (has_perm('contentions'));

create policy lf_read on lost_found for select using (registered());
create policy lf_insert on lost_found for insert with check (reported_by = me());
create policy lf_update on lost_found for update using (reported_by = me() or is_host());

create policy audit_read on audit_logs for select using (is_host());
create policy audit_insert on audit_logs for insert with check (actor_id = me());

-- ---------- Storage (private buckets) ----------
insert into storage.buckets (id, name, public) values ('tickets','tickets', false), ('evidence','evidence', false), ('lostfound','lostfound', false)
  on conflict (id) do nothing;

create policy "tickets: owner or travel staff read" on storage.objects for select
  using (bucket_id = 'tickets' and ((storage.foldername(name))[1] = me()::text or has_perm('travel')));
create policy "tickets: travel staff write" on storage.objects for insert
  with check (bucket_id = 'tickets' and has_perm('travel'));
create policy "evidence: owner or reviewer read" on storage.objects for select
  using (bucket_id = 'evidence' and ((storage.foldername(name))[1] = me()::text or has_perm('contentions')));
create policy "evidence: owner write" on storage.objects for insert
  with check (bucket_id = 'evidence' and (storage.foldername(name))[1] = me()::text);
create policy "lostfound: members read" on storage.objects for select using (bucket_id = 'lostfound' and registered());
create policy "lostfound: owner write" on storage.objects for insert
  with check (bucket_id = 'lostfound' and (storage.foldername(name))[1] = me()::text);

-- ---------- Realtime ----------
alter publication supabase_realtime add table
  profiles, events, event_participants, att_sessions, attendance, meeting_points, locations, sos_alerts,
  travel_legs, tickets, contentions, announcements, lost_found;

-- =====================================================================
-- BOOTSTRAP THE HOST (run once, after the script above, with YOUR email):
--
--   with p as (
--     insert into profiles(name, email, role, perms, claimed, avatar_hue)
--     values ('Your Name', 'you@iitdh.ac.in', 'host',
--             array['attendance','travel','contentions','announce','meeting_points','events','people'], false, 280)
--     returning id)
--   insert into invites(profile_id, code) select id, 'HOST-0001' from p;
--
--   insert into clubs(name,color) values
--     ('Udghosh','#ff6a00'),('Quiz','#ffffff'),('Sapphire','#ff8a1f'),('PAF','#ffa040'),
--     ('Aesthetica','#cfcfcf'),('Focus','#ffd9a8'),('Eunoia','#e55a00'),('Rhapsody','#ffb870');
--
-- Then open the app → sign in with that email → enter invite code HOST-0001.
-- =====================================================================
