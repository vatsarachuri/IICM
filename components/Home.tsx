'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowRight, Bell, CalendarClock, ClipboardCheck, Gavel, MapPin, Megaphone, QrCode, Radio, Sparkles, Ticket, Train, Bus, Users,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import type { Profile } from '@/lib/types';
import { countdown, fmtDT, fmtTime, fmtDate, isMoment, relTime, sessionApplies, visibleAnnouncements } from '@/lib/utils';
import { Avatar, Btn, Card, Chip, Input, Ring, Stat } from './ui';
import ScanButton from './QRScanner';
import type { Screen } from './Shell';

function Digits({ to, done }: { to: string; done: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const c = countdown(to, now);
  if (c.past) return <div className="rounded-2xl bg-black/30 px-3 py-3 text-center font-display text-2xl font-bold uppercase text-[#ff6a00]">{done}</div>;
  const cells: [number, string][] = [[c.d, 'days'], [c.h, 'hrs'], [c.m, 'min'], [c.s, 'sec']];
  return (
    <div className="flex gap-2">
      {cells.map(([v, l]) => (
        <div key={l} className="min-w-[58px] flex-1 rounded-2xl bg-black/30 px-2 py-2.5 text-center backdrop-blur">
          <div className="font-display text-2xl font-bold tabular-nums md:text-3xl">{String(v).padStart(2, '0')}</div>
          <div className="text-[10px] font-semibold uppercase tracking-widest text-white/50">{l}</div>
        </div>
      ))}
    </div>
  );
}

export default function HomeScreen({ go }: { go: (s: Screen) => void }) {
  const { me: meMaybe, db, isStaff, isHost, can, checkIn, toast } = useStore();
  const me = meMaybe as Profile; // page.tsx only renders screens when signed in
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const club = db.clubs.find((c) => c.id === me.club_id);
  const now = Date.now();

  const myEvents = useMemo(() => {
    const ids = new Set(db.event_participants.filter((p) => p.user_id === me.id).map((p) => p.event_id));
    return db.events.filter((e) => ids.has(e.id)).sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [db.events, db.event_participants, me.id]);
  const next = myEvents.find((e) => new Date(e.end_time).getTime() > now);

  const myLegs = useMemo(() => {
    const ids = db.tickets.filter((t) => t.user_id === me.id).map((t) => t.leg_id);
    return db.travel_legs.filter((l) => ids.includes(l.id)).sort((a, b) => a.departure.localeCompare(b.departure));
  }, [db.tickets, db.travel_legs, me.id]);
  const nextLeg = myLegs.find((l) => new Date(l.departure).getTime() > now);
  const myTicket = nextLeg ? db.tickets.find((t) => t.leg_id === nextLeg.id && t.user_id === me.id) : null;

  // command-centre numbers
  // coordinators only receive their own club's attendance rows, so only measure what they can see
  const fullScope = isHost || me.role === 'poc';
  const lastSession = [...db.att_sessions].filter((s) => fullScope || sessionApplies(s, me)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const sessRows = lastSession ? db.attendance.filter((a) => a.session_id === lastSession.id) : [];
  const expected = lastSession ? db.profiles.filter((p) => sessionApplies(lastSession, p) && (fullScope || p.club_id === me.club_id)) : [];
  const present = new Set(sessRows.filter((r) => r.status === 'present').map((r) => r.user_id));
  const sessPct = expected.length ? (expected.filter((p) => present.has(p.id)).length / expected.length) * 100 : 0;
  const rollClubs = db.clubs.filter((c) => (fullScope || c.id === me.club_id) && (!lastSession || lastSession.scope === 'all' || lastSession.club_id === c.id));
  const pending = db.contentions.filter((c) => ['submitted', 'under_review'].includes(c.status)).length;
  const sharing = db.locations.filter((l) => new Date(l.expires_at).getTime() > now).length;
  const sos = isHost || can('contentions') ? db.sos_alerts.filter((s) => !s.resolved) : [];
  const notices = visibleAnnouncements(db.announcements, me);
  const first = me.name.split(' ')[0];
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const submit = async () => {
    setBusy(true);
    const e = await checkIn(code);
    setBusy(false);
    if (e) toast(e, 'err'); else { toast('Attendance marked — you\'re checked in'); setCode(''); }
  };

  return (
    <div className="space-y-5">
      {/* hero */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/50">{greet},</p>
          <h1 className="font-display text-3xl font-bold md:text-4xl">{first} </h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {club && <Chip color={club.color}>{club.name}</Chip>}
            <Chip color="#ff6a00" className="capitalize">{me.role.replace('_', ' ')}</Chip>
            {me.bus && <Chip color="#ff8a1f"><Bus size={11} />{me.bus}</Chip>}
          </div>
        </div>
        <div className="lg:hidden"><Avatar name={me.name} hue={me.avatar_hue} size={64} ring="#ff6a00" /></div>
      </div>

      {sos.length > 0 && (
        <button onClick={() => go('map')} className="tap flex w-full items-center gap-3 rounded-3xl border border-neon-red/50 bg-neon-red/15 p-4 text-left">
          <span className="grid h-11 w-11 animate-pulse place-items-center rounded-2xl bg-neon-red"><AlertTriangle size={22} /></span>
          <span className="flex-1"><b>{sos.length} active SOS alert{sos.length > 1 ? 's' : ''}</b><br /><span className="text-sm text-white/60">{db.profiles.find((p) => p.id === sos[0].user_id)?.name} · {relTime(sos[0].created_at)}</span></span>
          <ArrowRight />
        </button>
      )}

      {/* next up */}
      <Card glow="violet" className="relative overflow-hidden p-5 md:p-6">
        <div className="relative">
          {next ? (
            <>
              <div className="mb-3 flex items-center justify-between">
                <Chip color="#ff6a00" solid><Sparkles size={11} />UP NEXT FOR YOU</Chip>
                <button onClick={() => go('schedule')} className="text-xs font-semibold text-white/60 hover:text-white">Full schedule →</button>
              </div>
              <h2 className="font-display text-2xl font-bold leading-tight md:text-3xl">{next.title}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60">
                <span className="inline-flex items-center gap-1"><CalendarClock size={14} />{fmtDate(next.start_time)} · {fmtTime(next.start_time)}</span>
                <span className="inline-flex items-center gap-1"><MapPin size={14} />{next.venue}</span>
              </p>
              <div className="mt-4 rounded-2xl bg-neon-amber/10 px-3 py-2 text-sm text-neon-amber">{isMoment(next) ? 'At' : 'Report by'} <b>{fmtTime(next.reporting_time)}</b> · {relTime(next.reporting_time)}</div>
              <div className="mt-4"><Digits to={next.start_time} done="Happening now" /></div>
            </>
          ) : nextLeg ? (
            <>
              <Chip color="#ff8a1f" solid>NEXT JOURNEY</Chip>
              <h2 className="mt-3 font-display text-2xl font-bold">{nextLeg.label}</h2>
              <p className="mt-1 text-sm text-white/60">Departs {fmtDT(nextLeg.departure)}</p>
              <div className="mt-4"><Digits to={nextLeg.departure} done="Departed" /></div>
            </>
          ) : (
            <div className="py-4 text-center text-white/60">No upcoming events. Enjoy! </div>
          )}
        </div>
      </Card>

      {/* quick tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([
          ['schedule', 'My Schedule', <CalendarClock key="s" size={22} />, '#ff6a00', `${myEvents.length} events`],
          ['tickets', 'My Tickets', <Ticket key="t" size={22} />, '#ffa040', `${myLegs.length} journeys`],
          ['map', 'Live Map', <MapPin key="m" size={22} />, '#ff8a1f', `${sharing} sharing`],
          ['attendance', isStaff ? 'Attendance' : 'Check-in', <ClipboardCheck key="a" size={22} />, '#ff6a00', isStaff ? 'Manage' : 'Scan / code'],
        ] as [Screen, string, React.ReactNode, string, string][]).map(([id, label, icon, color, sub]) => (
          <button key={id} onClick={() => go(id)} className="tap lift glass group relative overflow-hidden rounded-3xl p-4 text-left">
            <span className="relative grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${color}26`, color }}>{icon}</span>
            <div className="relative mt-3 font-display font-semibold">{label}</div>
            <div className="relative text-xs text-white/45">{sub}</div>
          </button>
        ))}
      </div>

      {/* check-in */}
      <Card className="p-4">
        <div className="mb-3 flex items-center gap-2 font-display font-semibold"><QrCode size={18} className="text-neon-lime" /> Quick attendance check-in</div>
        <div className="flex gap-2">
          <Input placeholder="6-letter code" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && submit()} className="font-mono text-lg tracking-[.35em]" />
          <Btn variant="lime" disabled={busy || code.length < 4} onClick={submit}>Check in</Btn>
        </div>
        <ScanButton className="mt-2 w-full" />
        <p className="mt-2 text-xs text-white/40">Or scan the QR your POC shows with your phone camera — it opens this app and checks you in.</p>
      </Card>

      {/* next journey */}
      {nextLeg && next && (
        <Card className="flex items-center gap-4 p-4">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-neon-amber/20 text-neon-amber">{nextLeg.mode === 'train' ? <Train size={22} /> : <Bus size={22} />}</span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45">Next journey</div>
            <div className="truncate font-semibold">{nextLeg.label}</div>
            <div className="text-xs text-white/50">{fmtDT(nextLeg.departure)}{myTicket ? ` · ${myTicket.coach} / ${myTicket.seat}` : ''}</div>
          </div>
          <Btn size="sm" variant="soft" onClick={() => go('tickets')}>Ticket</Btn>
        </Card>
      )}

      {/* command centre */}
      {isStaff && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 pt-2 font-display text-xl font-bold"><Radio size={20} className="text-neon-pink" /> Command centre</div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Contingent" value={db.profiles.length} sub={`${db.profiles.filter((p) => p.claimed).length} joined`} color="#ff6a00" icon={<Users size={20} />} />
            <Stat label="Last roll call" value={`${Math.round(sessPct)}%`} sub={lastSession?.title ?? '—'} color="#ff6a00" icon={<ClipboardCheck size={20} />} />
            <Stat label="Contentions" value={pending} sub="awaiting review" color="#ff3b00" icon={<Gavel size={20} />} />
            <Stat label="On map" value={sharing} sub="sharing location" color="#ff8a1f" icon={<MapPin size={20} />} />
          </div>
          <Card className="p-4">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/45">Last roll call · by club</div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-7">
              {rollClubs.map((c) => {
                const members = db.profiles.filter((p) => p.club_id === c.id);
                const pres = lastSession ? members.filter((m) => sessRows.find((r) => r.user_id === m.id && r.status === 'present')).length : 0;
                const pct = members.length ? (pres / members.length) * 100 : 0;
                return (
                  <div key={c.id} className="flex flex-col items-center gap-1.5 text-center">
                    <Ring value={pct} size={68} stroke={7} from={c.color} to="#ffffff"><span className="text-sm font-bold">{Math.round(pct)}%</span></Ring>
                    <div className="text-xs font-semibold">{c.name}</div>
                    <div className="text-[10px] text-white/40">{pres}/{members.length}</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </section>
      )}

      {/* announcements */}
      <section className="space-y-3">
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2 font-display text-xl font-bold"><Megaphone size={20} className="text-neon-blue" /> Announcements</div>
          <button onClick={() => go('notices')} className="text-xs font-semibold text-white/50 hover:text-white">See all</button>
        </div>
        {notices.slice(0, 2).map((a) => (
          <Card key={a.id} className={`p-4 ${a.priority === 'urgent' ? 'border-neon-red/40' : ''}`}>
            <div className="flex items-center gap-2 font-semibold">{a.priority === 'urgent' && <Chip color="#ff3b00" solid><Bell size={10} />URGENT</Chip>}{a.title}</div>
            <p className="mt-1 text-sm text-white/55">{a.body}</p>
            <div className="mt-2 text-[11px] text-white/35">{relTime(a.created_at)}</div>
          </Card>
        ))}
      </section>
    </div>
  );
}
