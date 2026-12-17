-- =====================================================================
-- ContingentOS · patch: web-push subscriptions + code-only login
-- Run once in Supabase SQL Editor (after schema.sql).
-- Also enable: Authentication → Providers → "Allow anonymous sign-ins".
-- Also raise: Authentication → Rate Limits → "Anonymous sign-ins" (default 30/hour/IP; a shared campus/venue IP will hit it).
-- =====================================================================

-- ---------- push subscriptions ----------
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
create policy ps_own_read   on push_subscriptions for select using (user_id = me());
create policy ps_own_insert on push_subscriptions for insert with check (user_id = me());
create policy ps_own_update on push_subscriptions for update using (user_id = me()) with check (user_id = me());
create policy ps_own_delete on push_subscriptions for delete using (user_id = me());

-- dedupe log so each reminder is sent once
create table if not exists push_log (key text primary key, sent_at timestamptz not null default now());
alter table push_log enable row level security;   -- no policies: service role only

-- ---------- code-only login ----------
-- The invite code is the credential. An anonymous session may (re)claim a profile, which moves it to the
-- new device and signs the old one out. Email-authenticated profiles keep the strict email-match + single-use rule.
create or replace function public.claim_invite(p_code text) returns profiles
language plpgsql security definer set search_path = public as $$
declare v_inv invites; v_p profiles; v_anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into v_inv from invites where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Invalid invite code'; end if;
  select * into v_p from profiles where id = v_inv.profile_id;
  if v_p.claimed and not v_anon then raise exception 'This invite was already used'; end if;
  if not v_anon and v_p.email is not null and lower(v_p.email) <> lower(coalesce(auth.jwt() ->> 'email','')) then
    raise exception 'Your login email does not match the roster email for this invite';
  end if;
  -- one device session per profile: detach any other auth identity first
  update profiles set auth_id = null where auth_id = auth.uid() and id <> v_p.id;
  update profiles set auth_id = auth.uid(), claimed = true where id = v_p.id returning * into v_p;
  insert into audit_logs(actor_id, action, detail) values (v_p.id, case when v_anon then 'invite.claim_code' else 'invite.claim' end, v_p.name);
  return v_p;
end $$;

-- ---------- push triggers: call the Edge Function on new announcements / SOS / meeting points / leg status ----------
-- 1) Deploy the function (see PUSH_SETUP.md), 2) replace <PROJECT_REF> and <PUSH_SECRET>, 3) run:
create extension if not exists pg_net;
create extension if not exists pg_cron;

create or replace function public.notify_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type','application/json','x-push-secret','<PUSH_SECRET>'),
    body := jsonb_build_object('type', TG_OP, 'table', TG_TABLE_NAME, 'record', to_jsonb(NEW), 'old_record', case when TG_OP = 'UPDATE' then to_jsonb(OLD) else null end)
  );
  return NEW;
end $$;

drop trigger if exists push_announcements on announcements;
create trigger push_announcements after insert on announcements for each row execute function notify_push();
drop trigger if exists push_sos on sos_alerts;
create trigger push_sos after insert on sos_alerts for each row execute function notify_push();
drop trigger if exists push_meeting on meeting_points;
create trigger push_meeting after insert on meeting_points for each row execute function notify_push();
drop trigger if exists push_legs on travel_legs;
create trigger push_legs after update on travel_legs for each row when (OLD.status is distinct from NEW.status) execute function notify_push();

-- event reminders: every minute
select cron.schedule('contingentos-reminders', '* * * * *', $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type','application/json','x-push-secret','<PUSH_SECRET>'),
    body := '{"type":"reminders"}'::jsonb)
$$);
select cron.schedule('contingentos-purge-locations', '*/15 * * * *', $$ select public.purge_expired_locations() $$);

-- ---------- scale: live locations are polled by the client, not pushed over realtime ----------
-- (165 phones x 165 listeners would exceed Supabase realtime message limits)
alter publication supabase_realtime drop table locations;
create index if not exists locations_expires_idx on locations (expires_at);

-- ---------- locations: members upload only; host/POC read everyone (cuts egress ~95%) ----------
drop policy if exists loc_read on locations;
create policy loc_read on locations for select
  using (registered() and expires_at > now() and (id = me() or my_role() in ('host','poc')));
