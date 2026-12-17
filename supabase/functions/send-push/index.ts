// Supabase Edge Function: send-push
// Deploy:  supabase functions deploy send-push --no-verify-jwt
// Secrets: supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com PUSH_SECRET=...
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

type Payload = { title: string; body: string; url?: string; tag?: string };

async function sendTo(userIds: string[] | 'all', p: Payload) {
  let q = sb.from('push_subscriptions').select('id,user_id,endpoint,p256dh,auth');
  if (userIds !== 'all') { if (!userIds.length) return 0; q = q.in('user_id', userIds); }
  const { data: subs } = await q;
  let ok = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(p), { TTL: 3600, urgency: 'high' });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from('push_subscriptions').delete().eq('id', s.id);
    }
  }));
  return ok;
}

const REMINDERS = [
  { key: '24h', ms: 24 * 36e5, label: '24 hours to go' },
  { key: '2h', ms: 2 * 36e5, label: '2 hours to go' },
  { key: '30m', ms: 30 * 6e4, label: 'Report in 30 minutes' },
];

async function reminders() {
  const now = Date.now();
  let sent = 0;
  for (const r of REMINDERS) {
    // events whose (reporting_time - r.ms) fell within the last 2 minutes
    const from = new Date(now + r.ms - 120_000).toISOString();
    const to = new Date(now + r.ms).toISOString();
    const { data: evs } = await sb.from('events').select('id,title,venue,reporting_time').gte('reporting_time', from).lte('reporting_time', to);
    for (const ev of evs ?? []) {
      const key = `${ev.id}:${r.key}`;
      const { error } = await sb.from('push_log').insert({ key });
      if (error) continue; // already sent
      const { data: parts } = await sb.from('event_participants').select('user_id').eq('event_id', ev.id);
      sent += await sendTo((parts ?? []).map((p) => p.user_id), { title: `⏰ ${r.label}`, body: `${ev.title} · ${ev.venue}`, url: '/#schedule', tag: key });
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.headers.get('x-push-secret') !== Deno.env.get('PUSH_SECRET')) return new Response('forbidden', { status: 403 });
  const body = await req.json().catch(() => ({}));
  let sent = 0;

  if (body.type === 'reminders') sent = await reminders();
  else if (body.table === 'announcements' && body.type === 'INSERT') {
    const a = body.record;
    let ids: string[] | 'all' = 'all';
    if (a.club_id) { const { data } = await sb.from('profiles').select('id').or(`club_id.eq.${a.club_id},role.neq.participant`); ids = (data ?? []).map((x) => x.id); }
    sent = await sendTo(ids, { title: a.priority === 'urgent' ? `URGENT · ${a.title}` : a.title, body: a.body, url: '/#notices', tag: `an-${a.id}` });
  } else if (body.table === 'meeting_points' && body.type === 'INSERT') {
    const m = body.record;
    sent = await sendTo('all', { title: `Common point: ${m.name}`, body: m.deadline ? `Be there by ${new Date(m.deadline).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : m.description, url: '/#map', tag: `mp-${m.id}` });
  } else if (body.table === 'sos_alerts' && body.type === 'INSERT') {
    const s = body.record;
    const { data: who } = await sb.from('profiles').select('name').eq('id', s.user_id).single();
    const { data: staff } = await sb.from('profiles').select('id,role,perms').in('role', ['host', 'poc']);
    const ids = (staff ?? []).filter((p) => p.role === 'host' || (p.perms ?? []).includes('contentions')).map((p) => p.id);
    sent = await sendTo(ids, { title: 'SOS ALERT', body: `${who?.name ?? 'A member'} needs help — open the map`, url: '/#map', tag: `sos-${s.id}` });
  } else if (body.table === 'travel_legs' && body.type === 'UPDATE') {
    const l = body.record;
    const { data: t } = await sb.from('tickets').select('user_id').eq('leg_id', l.id);
    sent = await sendTo([...new Set((t ?? []).map((x: { user_id: string }) => x.user_id))] as string[], { title: `${l.label}: ${l.status}`, body: 'Travel status updated', url: '/#tickets', tag: `leg-${l.id}-${l.status}` });
  }
  return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } });
});
