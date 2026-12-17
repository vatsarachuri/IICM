'use client';
import React, { useMemo, useState } from 'react';
import { Bell, BellOff, CalendarDays, CalendarPlus, Check, Clock, MapPin, Pencil, Plus, Search, Trash2, UserCheck, Users } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, dayKey, download, fmtDate, fmtDT, fmtTime, isMoment, relTime, toICS, toLocalInput, uid } from '@/lib/utils';
import { mutedMap, remindersFor, toggleMuted } from '@/lib/notify';
import type { EventT, Profile } from '@/lib/types';
import { Avatar, Btn, Card, Chip, Empty, Field, Header, Input, Modal, Pills, Select, Textarea } from './ui';

const CAT_COLOR: Record<string, string> = { Ceremony: '#ffa040', General: '#ff6a00' };

export default function Schedule() {
  const { me: meMaybe, db, can, upsert, upsertMany, remove, log, toast } = useStore();
  const me = meMaybe as Profile;
  const [view, setView] = useState<'mine' | 'club' | 'all'>('mine');
  const [day, setDay] = useState<string>('');
  const [sel, setSel] = useState<string | null>(null);
  const [edit, setEdit] = useState<Partial<EventT> | null>(null);
  const [, force] = useState(0);
  const canEdit = can('events');
  const now = Date.now();

  const mineIds = useMemo(() => new Set(db.event_participants.filter((p) => p.user_id === me.id).map((p) => p.event_id)), [db.event_participants, me.id]);
  const events = useMemo(() => [...db.events].sort((a, b) => a.start_time.localeCompare(b.start_time)), [db.events]);
  const myClub = db.clubs.find((c) => c.id === me.club_id);
  const clubEvents = useMemo(() => events.filter((e) => me.club_id && e.club_id === me.club_id), [events, me.club_id]);
  const shown = view === 'mine' ? events.filter((e) => mineIds.has(e.id)) : view === 'club' ? clubEvents : events;
  const days = useMemo(() => Array.from(new Set(shown.map((e) => dayKey(e.start_time)))), [shown]);
  const activeDay = days.includes(day) ? day : days.find((d) => d >= dayKey(new Date().toISOString())) ?? days[0];
  const list = shown.filter((e) => dayKey(e.start_time) === activeDay);
  const selEvent = db.events.find((e) => e.id === sel) || null;
  const muted = mutedMap();

  const color = (e: EventT) => (e.club_id ? db.clubs.find((c) => c.id === e.club_id)?.color : CAT_COLOR[e.category]) ?? '#ff6a00';

  const exportICS = () => {
    const mine = events.filter((e) => mineIds.has(e.id));
    download('my-inter-iit-schedule.ics', toICS(mine.map((e) => ({ id: e.id, title: e.title, start: e.reporting_time, end: e.end_time, where: `${e.venue}, ${e.city}`, desc: `Event starts ${fmtTime(e.start_time)}. ${e.instructions}` }))), 'text/calendar');
    toast('Calendar file downloaded');
  };

  return (
    <div>
      <Header
        title="Schedule"
        sub={view === 'mine' ? `${mineIds.size} events you're taking part in` : view === 'club' ? `${clubEvents.length} events for ${myClub?.name ?? 'your club'}` : `${events.length} events across the meet`}
        right={
          <div className="flex gap-2">
            <Btn size="sm" variant="ghost" onClick={exportICS} icon={<CalendarPlus size={15} />}><span className="hidden sm:inline">Add to calendar</span></Btn>
            {canEdit && <Btn size="sm" onClick={() => setEdit({})} icon={<Plus size={15} />}>Event</Btn>}
          </div>
        }
      />
      <Pills className="mb-4" value={view} onChange={setView} items={[
        { id: 'mine', label: 'My events', count: mineIds.size },
        ...((me.role === 'poc' || me.role === 'club_coordinator') && myClub ? [{ id: 'club' as const, label: `${myClub.name} events`, count: clubEvents.length }] : []),
        { id: 'all', label: 'Whole meet', count: events.length },
      ]} />

      {days.length === 0 ? (
        <Empty icon={<CalendarDays size={26} />} title="Nothing scheduled" hint={view === 'mine' ? 'You are not assigned to any event yet. Your club coordinator will add you.' : 'No events have been uploaded.'} />
      ) : (
        <>
          <div className="scroll-x mb-5 -mx-4 px-4 lg:mx-0 lg:px-0">
            {days.map((d) => {
              const dt = new Date(d + 'T00:00');
              const active = d === activeDay;
              const n = shown.filter((e) => dayKey(e.start_time) === d).length;
              return (
                <button key={d} onClick={() => setDay(d)} className={cx('tap shrink-0 rounded-2xl px-4 py-2.5 text-center transition', active ? 'bg-[#ff6a00] text-black' : 'glass')}>
                  <div className={cx('text-[10px] font-bold uppercase tracking-widest', active ? 'text-white/80' : 'text-white/40')}>{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</div>
                  <div className="font-display text-2xl font-bold leading-none">{dt.getDate()}</div>
                  <div className={cx('text-[10px] font-semibold', active ? 'text-white/80' : 'text-white/40')}>{dt.toLocaleDateString('en-IN', { month: 'short' })} · {n}</div>
                </button>
              );
            })}
          </div>

          <div className="relative space-y-3 pl-0 md:pl-2">
            {list.map((e) => {
              const c = color(e);
              const mine = mineIds.has(e.id);
              const past = new Date(e.end_time).getTime() < now;
              const live = new Date(e.start_time).getTime() <= now && !past;
              const mute = muted[e.id];
              return (
                <div key={e.id} className="flex gap-3">
                  <div className="w-14 shrink-0 pt-4 text-right">
                    <div className="font-display text-sm font-bold">{fmtTime(e.start_time).replace(' ', ' ')}</div>
                    {!isMoment(e) && <div className="text-[10px] text-white/35">{fmtTime(e.end_time)}</div>}
                  </div>
                  <button onClick={() => setSel(e.id)} className={cx('tap lift glass relative flex-1 overflow-hidden rounded-3xl p-4 text-left', past && 'opacity-50')}>
                    <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: c }} />
                    <div className="flex items-start justify-between gap-2 pl-2">
                      <div className="min-w-0">
                        <div className="mb-1.5 flex flex-wrap gap-1.5">
                          <Chip color={c}>{e.category}</Chip>
                          {mine && <Chip color="#ff6a00"><UserCheck size={10} />You&apos;re in</Chip>}
                          {live && <Chip color="#ff3b00" solid>● LIVE</Chip>}
                        </div>
                        <div className="font-display text-lg font-semibold leading-snug">{e.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-white/55">
                          <span className="inline-flex items-center gap-1"><MapPin size={12} />{e.venue}</span>
                          <span className="inline-flex items-center gap-1 text-neon-amber"><Clock size={12} />{isMoment(e) ? 'Due' : 'Report'} {fmtTime(e.reporting_time)}</span>
                        </div>
                      </div>
                      {mine && (mute ? <BellOff size={16} className="mt-1 shrink-0 text-white/30" /> : <Bell size={16} className="mt-1 shrink-0 text-neon-pink" />)}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* detail */}
      <Modal open={!!selEvent} onClose={() => setSel(null)} title={selEvent?.title} wide={canEdit}>
        {selEvent && (
          <EventDetail
            ev={selEvent} color={color(selEvent)} mine={mineIds.has(selEvent.id)} canEdit={canEdit}
            onMute={() => { toggleMuted(selEvent.id); force((n) => n + 1); }}
            onEdit={() => { setEdit(selEvent); setSel(null); }}
            onDelete={() => { if (!window.confirm(`Delete "${selEvent.title}"?`)) return; remove('events', selEvent.id); log('event.delete', selEvent.title); setSel(null); toast('Event deleted'); }}
          />
        )}
      </Modal>

      {/* add / edit */}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit event' : 'Add event'}>
        {edit && (
          <EventForm
            init={edit}
            onSave={(ev, autoClub) => {
              upsert('events', ev);
              if (autoClub && ev.club_id) {
                const have = new Set(db.event_participants.filter((p) => p.event_id === ev.id).map((p) => p.user_id));
                upsertMany('event_participants', db.profiles.filter((p) => p.club_id === ev.club_id && !have.has(p.id)).map((p) => ({ id: uid(), event_id: ev.id, user_id: p.id })));
              }
              if (!ev.club_id && !edit.id) upsertMany('event_participants', db.profiles.map((p) => ({ id: uid(), event_id: ev.id, user_id: p.id })));
              log(edit.id ? 'event.update' : 'event.create', ev.title);
              toast(edit.id ? 'Event updated' : 'Event added — participants notified');
              setEdit(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function EventDetail({ ev, color, mine, canEdit, onMute, onEdit, onDelete }: { ev: EventT; color: string; mine: boolean; canEdit: boolean; onMute: () => void; onEdit: () => void; onDelete: () => void }) {
  const { db, upsert, upsertMany, remove, log } = useStore();
  const [q, setQ] = useState('');
  const muted = mutedMap()[ev.id];
  const parts = db.event_participants.filter((p) => p.event_id === ev.id);
  const inSet = new Map(parts.map((p) => [p.user_id, p.id]));
  const club = db.clubs.find((c) => c.id === ev.club_id);
  const people = db.profiles.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 60);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5"><Chip color={color}>{ev.category}</Chip>{club ? <Chip color={club.color}>{club.name}</Chip> : <Chip color="#ffa040">Whole contingent</Chip>}<Chip color="#ff8a1f">{ev.city}</Chip></div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        {[['Starts', fmtDT(ev.start_time)], ['Ends', fmtTime(ev.end_time)], ['Reporting', fmtDT(ev.reporting_time)], ['Venue', ev.venue], ['Coordinator', ev.coordinator || '—'], ['Participants', String(parts.length)]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/[.06] p-3"><div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">{k}</div><div className="mt-0.5 font-semibold">{v}</div></div>
        ))}
      </div>
      {ev.instructions && <div className="rounded-2xl border border-neon-amber/30 bg-neon-amber/10 p-3 text-sm text-neon-amber">{ev.instructions}</div>}

      {mine && (
        <div className="rounded-2xl bg-white/[.06] p-3">
          <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Your reminders</span>
            <Btn size="sm" variant={muted ? 'soft' : 'ghost'} onClick={onMute} icon={muted ? <BellOff size={14} /> : <Bell size={14} />}>{muted ? 'Muted' : 'On'}</Btn></div>
          <div className="space-y-1.5">
            {remindersFor(ev).map((r) => (
              <div key={r.id} className={cx('flex items-center justify-between text-sm', muted && 'opacity-40')}><span>{r.label}</span><span className="text-white/45">{r.at > Date.now() ? relTime(new Date(r.at).toISOString()) : 'sent'}</span></div>
            ))}
          </div>
        </div>
      )}

      {canEdit && (
        <div className="space-y-3 rounded-2xl bg-white/[.04] p-3">
          <div className="flex items-center gap-2 text-sm font-semibold"><Users size={16} className="text-neon-cyan" /> Manage participants</div>
          <div className="scroll-x">
            {db.clubs.map((c) => {
              const members = db.profiles.filter((p) => p.club_id === c.id);
              const allIn = members.length > 0 && members.every((m) => inSet.has(m.id));
              return (
                <button key={c.id} onClick={() => {
                  if (allIn) members.forEach((m) => inSet.get(m.id) && remove('event_participants', inSet.get(m.id)!));
                  else upsertMany('event_participants', members.filter((m) => !inSet.has(m.id)).map((m) => ({ id: uid(), event_id: ev.id, user_id: m.id })));
                  log('event.participants', `${allIn ? 'removed' : 'added'} ${c.name} · ${ev.title}`);
                }} className="tap shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold" style={{ background: allIn ? c.color : `${c.color}22`, color: allIn ? '#000000' : c.color }}>
                  {allIn ? '' : '+ '}{c.name}
                </button>
              );
            })}
          </div>
          <div className="relative"><Search size={15} className="absolute left-3 top-3.5 text-white/40" /><Input className="pl-9" placeholder="Search members…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
            {people.map((p) => {
              const on = inSet.has(p.id);
              return (
                <button key={p.id} onClick={() => { if (on) remove('event_participants', inSet.get(p.id)!); else upsert('event_participants', { id: uid(), event_id: ev.id, user_id: p.id }); }}
                  className="tap flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-white/[.06]">
                  <Avatar name={p.name} hue={p.avatar_hue} size={30} />
                  <span className="flex-1 truncate text-sm">{p.name}<span className="ml-2 text-[11px] text-white/35">{db.clubs.find((c) => c.id === p.club_id)?.name}</span></span>
                  <span className={cx('grid h-6 w-6 place-items-center rounded-full border', on ? 'border-transparent bg-[#ff6a00] text-black' : 'border-white/20')}>{on && <Check size={14} />}</span>
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 pt-1"><Btn size="sm" variant="soft" onClick={onEdit} icon={<Pencil size={14} />}>Edit</Btn><Btn size="sm" variant="danger" onClick={onDelete} icon={<Trash2 size={14} />}>Delete</Btn></div>
        </div>
      )}
    </div>
  );
}

function EventForm({ init, onSave }: { init: Partial<EventT>; onSave: (e: EventT, autoClub: boolean) => void }) {
  const { db } = useStore();
  const baseStart = init.start_time ?? new Date(Date.now() + 864e5).toISOString();
  const [f, setF] = useState({
    title: init.title ?? '', category: init.category ?? 'General', club_id: init.club_id ?? '',
    start: toLocalInput(baseStart), end: toLocalInput(init.end_time ?? new Date(new Date(baseStart).getTime() + 36e5).toISOString()),
    report: toLocalInput(init.reporting_time ?? new Date(new Date(baseStart).getTime() - 18e5).toISOString()),
    venue: init.venue ?? '', city: init.city ?? 'Mandi', coordinator: init.coordinator ?? '', instructions: init.instructions ?? '',
  });
  const [auto, setAuto] = useState(!init.id);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  // a cleared datetime input is '', and new Date('').toISOString() throws
  const timesOk = !!(f.report && f.start && f.end) && f.report <= f.start && f.start <= f.end;
  const valid = f.title.trim() && f.venue.trim() && timesOk;
  return (
    <div className="space-y-3">
      <Field label="Event name"><Input value={f.title} onChange={set('title')} placeholder="e.g. Group Dance · Prelims" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category"><Input value={f.category} onChange={set('category')} /></Field>
        <Field label="Club"><Select value={f.club_id} onChange={set('club_id')}><option value="">Whole contingent</option>{db.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts"><Input type="datetime-local" value={f.start} onChange={set('start')} /></Field>
        <Field label="Ends"><Input type="datetime-local" value={f.end} onChange={set('end')} /></Field>
      </div>
      <Field label="Reporting time"><Input type="datetime-local" value={f.report} onChange={set('report')} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Venue"><Input value={f.venue} onChange={set('venue')} /></Field>
        <Field label="City"><Select value={f.city} onChange={set('city')}>{['Mandi', 'Delhi', 'Gaya', 'Kharagpur', 'Dharwad'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
      </div>
      <Field label="Event coordinator"><Input value={f.coordinator} onChange={set('coordinator')} /></Field>
      <Field label="Special instructions"><Textarea value={f.instructions} onChange={set('instructions')} /></Field>
      {!timesOk && <p className="text-sm text-neon-red">Fill in all three times: reporting no later than the start, and the end no earlier than the start.</p>}
      {f.club_id && <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-fuchsia-500" /> Add every {db.clubs.find((c) => c.id === f.club_id)?.name} member as a participant</label>}
      <Btn className="w-full" size="lg" disabled={!valid} onClick={() => onSave({
        id: init.id ?? uid(), title: f.title.trim(), category: f.category, club_id: f.club_id || null,
        start_time: new Date(f.start).toISOString(), end_time: new Date(f.end).toISOString(), reporting_time: new Date(f.report).toISOString(),
        venue: f.venue, city: f.city, coordinator: f.coordinator, instructions: f.instructions,
      }, auto)}>Save event</Btn>
    </div>
  );
}
