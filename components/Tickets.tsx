'use client';
import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Bus, Download, FileText, Paperclip, Plane, Plus, Search, Ticket as TicketIcon, Train, Trash2, WifiOff } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, download, fmtDate, fmtDT, fmtTime, toCSV, toLocalInput, uid } from '@/lib/utils';
import type { LegStatus, Profile, TravelLeg } from '@/lib/types';
import { Avatar, Btn, Card, Chip, Empty, Field, Header, Input, Modal, Pills, Select } from './ui';

const STATUS: Record<LegStatus, { c: string; l: string }> = {
  scheduled: { c: '#8a8a8a', l: 'Scheduled' }, boarding: { c: '#ffa040', l: 'Boarding' }, departed: { c: '#ff8a1f', l: 'Departed' },
  arrived: { c: '#ff6a00', l: 'Arrived' }, delayed: { c: '#ff3b00', l: 'Delayed' },
};
const MODE_GRAD: Record<string, string> = {
  train: '#ff6a00', bus: '#ffffff', flight: '#ff8a1f',
};
const ModeIcon = ({ m, size = 18 }: { m: string; size?: number }) => (m === 'train' ? <Train size={size} /> : m === 'flight' ? <Plane size={size} /> : <Bus size={size} />);
const code3 = (s: string) => { const m = s.match(/\(([A-Z]{2,4})\)/); if (m) return m[1]; return s.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w.slice(0, 3)).join('').slice(0, 4).toUpperCase() || '—'; };

export function FileButton({ bucket, path, label = 'View file' }: { bucket: 'tickets' | 'evidence' | 'lostfound'; path: string; label?: string }) {
  const { fileUrl, toast } = useStore();
  return (
    <Btn size="sm" variant="soft" icon={<FileText size={14} />} onClick={async () => {
      // open the tab while still inside the tap: after an await, mobile browsers block it as a popup
      const tab = window.open('', '_blank');
      if (tab) tab.opener = null;
      try {
        let u = await fileUrl(bucket, path);
        if (u.startsWith('data:')) u = URL.createObjectURL(await (await fetch(u)).blob());
        if (tab) tab.location.href = u; else window.location.assign(u);
      } catch (e) { tab?.close(); toast((e as Error).message, 'err'); }
    }}>{label}</Btn>
  );
}

export default function Tickets() {
  const { me: meMaybe, db, can } = useStore();
  const me = meMaybe as Profile;
  const [tab, setTab] = useState<'mine' | 'manage'>('mine');
  const canTravel = can('travel');

  const mine = useMemo(() => db.tickets.filter((t) => t.user_id === me.id).map((t) => ({ t, leg: db.travel_legs.find((l) => l.id === t.leg_id)! })).filter((x) => x.leg).sort((a, b) => a.leg.departure.localeCompare(b.leg.departure)), [db.tickets, db.travel_legs, me.id]);

  return (
    <div>
      <Header title="Tickets" sub="Your journey, offline-ready" right={<Chip color="#ff6a00"><WifiOff size={11} />Cached offline</Chip>} />
      {canTravel && <Pills className="mb-4" value={tab} onChange={setTab} items={[{ id: 'mine', label: 'My tickets', count: mine.length }, { id: 'manage', label: 'Manage travel' }]} />}
      {tab === 'mine' || !canTravel ? <MyTickets mine={mine} me={me} /> : <ManageTravel />}
    </div>
  );
}

function MyTickets({ mine, me }: { mine: { t: import('@/lib/types').Ticket; leg: TravelLeg }[]; me: Profile }) {
  const now = Date.now();
  if (mine.length === 0) return <Empty icon={<TicketIcon size={26} />} title="No tickets yet" hint="Your travel POC will upload your tickets here." />;
  const nextIdx = mine.findIndex((x) => new Date(x.leg.departure).getTime() > now);
  return (
    <div className="space-y-6">
      {/* journey stepper */}
      <Card className="p-4">
        <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/45">Your journey</div>
        <div className="scroll-x items-stretch pb-1">
          {mine.map(({ leg }, i) => {
            const st = STATUS[leg.status]; const done = new Date(leg.arrival).getTime() < now;
            return (
              <div key={leg.id} className="flex shrink-0 items-center gap-2">
                <div className={cx('w-44 rounded-2xl p-3', i === nextIdx ? 'bg-white/[.12] ring-1 ring-neon-pink' : 'bg-white/[.06]', done && 'opacity-50')}>
                  <div className="flex items-center justify-between"><span className="text-white/60"><ModeIcon m={leg.mode} size={15} /></span><Chip color={st.c}>{st.l}</Chip></div>
                  <div className="mt-2 text-sm font-semibold leading-tight">{leg.label}</div>
                  <div className="mt-0.5 text-[11px] text-white/45">{fmtDate(leg.departure)} · {fmtTime(leg.departure)}</div>
                </div>
                {i < mine.length - 1 && <ArrowRight size={16} className="text-white/25" />}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {mine.map(({ t, leg }, i) => {
          const st = STATUS[leg.status];
          return (
            <div key={t.id} className={cx('animate-slideUp overflow-hidden rounded-lg border border-white/20', new Date(leg.arrival).getTime() < now && 'opacity-60')} style={{ animationDelay: `${i * 0.05}s` }}>
              <div className="relative p-5 text-black" style={{ background: MODE_GRAD[leg.mode] }}>
                
                <div className="relative flex items-center justify-between text-sm font-bold uppercase tracking-wider text-black">
                  <span className="inline-flex items-center gap-2"><ModeIcon m={leg.mode} />{leg.mode.toUpperCase()} · {leg.number}</span>
                  <Chip color="#000000" solid className="!text-white">{st.l}</Chip>
                </div>
                <div className="relative mt-5 flex items-center justify-between">
                  <div><div className="font-display text-4xl font-bold tracking-tight">{code3(leg.origin)}</div><div className="text-xs font-semibold text-black/70">{leg.origin}</div></div>
                  <div className="flex flex-1 items-center px-3"><div className="h-0.5 flex-1 bg-black" /><span className="mx-1 grid h-8 w-8 place-items-center rounded-full bg-black text-white"><ModeIcon m={leg.mode} size={15} /></span><div className="h-0.5 flex-1 bg-black" /></div>
                  <div className="text-right"><div className="font-display text-4xl font-bold tracking-tight">{code3(leg.destination)}</div><div className="text-xs font-semibold text-black/70">{leg.destination}</div></div>
                </div>
              </div>
              <div className="perf glass-strong p-5">
                <div className="grid grid-cols-3 gap-3 text-sm">
                  {[['Departs', fmtTime(leg.departure), fmtDate(leg.departure)], ['Arrives', fmtTime(leg.arrival), fmtDate(leg.arrival)], ['Seat', `${t.coach} / ${t.seat}`, t.coach === 'Bus' ? 'Bus seat' : 'Coach / Berth']].map(([k, v, s]) => (
                    <div key={k}><div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">{k}</div><div className="font-display text-lg font-bold">{v}</div><div className="text-[11px] text-white/45">{s}</div></div>))}
                </div>
                <div className="my-4 border-t border-dashed border-white/20" />
                <div className="flex items-end justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">Passenger</div>
                    <div className="truncate font-semibold">{me.name}</div>
                    {leg.mode !== 'bus' && (
                      <>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">PNR</div>
                        <div className="font-mono text-lg tracking-widest">{t.pnr || '—'}</div>
                      </>
                    )}
                    {t.file_path && (t.file_path.startsWith('http') ? (
                      <a href={t.file_path} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-1.5 rounded-xl bg-[#ff6a00] px-3 py-1.5 text-xs font-semibold text-black">
                        Open Ticket →
                      </a>
                    ) : (
                      <FileButton bucket="tickets" path={t.file_path} label="Open ticket PDF" />
                    ))}
                  </div>

                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ManageTravel() {
  const { me, db, upsert, remove, log, toast, uploadFile } = useStore();
  const [legOpen, setLegOpen] = useState(false);
  const [tixOpen, setTixOpen] = useState(false);
  const [bus, setBus] = useState('Bus 1');
  const isKgpPoc = me?.email?.toLowerCase() === 'mc24bt025@iitdh.ac.in';
  const legs = [...db.travel_legs].sort((a, b) => a.departure.localeCompare(b.departure));
  const buses = Array.from(new Set(db.profiles.map((p) => p.bus).filter(Boolean))) as string[];

  if (isKgpPoc) {
    const kgpLeg = legs.find((l) => l.id === 'L_KGP_HWH');
    const kgpTickets = db.tickets.filter((t) => t.leg_id === 'L_KGP_HWH');
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold">Kharagpur → Howrah</div>
            <div className="text-xs text-white/50">{kgpTickets.length} travellers · update PNR, coach & seat</div>
          </div>
          <Btn variant="cool" onClick={() => setTixOpen(true)} icon={<Paperclip size={16} />}>Add / Update Ticket</Btn>
        </div>
        <div className="space-y-2">
          {kgpTickets.map((t) => {
            const p = db.profiles.find((x) => x.id === t.user_id);
            if (!p) return null;
            return (
              <Card key={t.id} className="flex items-center justify-between gap-3 p-3.5">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-sm">{p.name}</div>
                  <div className="text-xs text-white/50">
                    {t.pnr === 'Pending' ? 'Not confirmed yet' : `PNR ${t.pnr} · ${t.coach} ${t.seat}`}
                  </div>
                </div>
                <Chip color={t.pnr === 'Pending' ? 'amber' : 'lime'}>
                  {t.pnr === 'Pending' ? 'Pending' : 'Confirmed'}
                </Chip>
              </Card>
            );
          })}
        </div>
        <Modal open={tixOpen} onClose={() => setTixOpen(false)} title="Assign Kharagpur → Howrah ticket">
          <TicketForm
            legs={kgpLeg ? [kgpLeg] : []}
            uploadFile={uploadFile}
            onSave={(t) => {
              const existing = db.tickets.find((x) => x.leg_id === 'L_KGP_HWH' && x.user_id === t.user_id);
              upsert('tickets', existing ? { ...t, id: existing.id } : t);
              log('ticket.assign', `${db.profiles.find((p) => p.id === t.user_id)?.name} · Kharagpur → Howrah`);
              toast('Kharagpur → Howrah ticket updated');
              setTixOpen(false);
            }}
          />
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2"><Btn onClick={() => setLegOpen(true)} icon={<Plus size={16} />}>Add leg</Btn><Btn variant="cool" onClick={() => setTixOpen(true)} icon={<Paperclip size={16} />}>Assign ticket</Btn></div>

      <section className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-white/45">Journey legs & convoy status</div>
        {legs.map((l) => {
          const n = db.tickets.filter((t) => t.leg_id === l.id).length;
          return (
            <Card key={l.id} className="flex flex-wrap items-center gap-3 p-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><ModeIcon m={l.mode} /></span>
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{l.label}</div><div className="text-xs text-white/45">{fmtDT(l.departure)} → {fmtTime(l.arrival)} · {n} tickets</div></div>
              <Select value={l.status} onChange={(e) => { upsert('travel_legs', { ...l, status: e.target.value as LegStatus }); log('leg.status', `${l.label} → ${e.target.value}`); toast(`${l.label}: ${e.target.value}`); }} className="!w-36 !py-2 text-sm">
                {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}
              </Select>
              <Btn size="sm" variant="ghost" aria-label={`Delete ${l.label}`} icon={<Trash2 size={14} />} onClick={() => { if (!window.confirm(`Delete "${l.label}" and its ${n} tickets?`)) return; remove('travel_legs', l.id); log('leg.delete', l.label); }} />
            </Card>
          );
        })}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between"><div className="text-xs font-semibold uppercase tracking-wider text-white/45">Bus-wise roster</div>
          <Btn size="sm" variant="ghost" icon={<Download size={14} />} onClick={() => download('bus-rosters.csv', toCSV([['Bus', 'Name', 'Club', 'Phone'], ...db.profiles.filter((p) => p.bus).sort((a, b) => (a.bus! < b.bus! ? -1 : 1)).map((p) => [p.bus, p.name, db.clubs.find((c) => c.id === p.club_id)?.name, p.phone])]), 'text/csv')}>CSV</Btn></div>
        <Pills value={bus} onChange={setBus} items={buses.sort().map((b) => ({ id: b, label: b, count: db.profiles.filter((p) => p.bus === b).length }))} />
        <Card className="mt-3 max-h-80 divide-y divide-white/5 overflow-y-auto p-2">
          {db.profiles.filter((p) => p.bus === bus).map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-2 py-1.5"><Avatar name={p.name} hue={p.avatar_hue} size={30} /><span className="flex-1 truncate text-sm">{p.name}</span><span className="text-xs text-white/40">{db.clubs.find((c) => c.id === p.club_id)?.name}</span></div>))}
        </Card>
      </section>

      <Modal open={legOpen} onClose={() => setLegOpen(false)} title="Add journey leg"><LegForm onSave={(l) => { upsert('travel_legs', l); log('leg.create', l.label); toast('Leg added'); setLegOpen(false); }} /></Modal>
      <Modal open={tixOpen} onClose={() => setTixOpen(false)} title="Assign ticket"><TicketForm legs={me?.email?.toLowerCase() === 'mc24bt025@iitdh.ac.in' ? legs.filter((l) => l.id === 'L_KGP_HWH') : legs} uploadFile={uploadFile} onSave={(t) => { upsert('tickets', t); log('ticket.assign', `${db.profiles.find((p) => p.id === t.user_id)?.name} · ${db.travel_legs.find((l) => l.id === t.leg_id)?.label}`); toast('Ticket assigned'); setTixOpen(false); }} /></Modal>
    </div>
  );
}

function LegForm({ onSave }: { onSave: (l: TravelLeg) => void }) {
  const [f, setF] = useState({ label: '', mode: 'train', number: '', origin: '', destination: '', dep: toLocalInput(), arr: toLocalInput(new Date(Date.now() + 36e5 * 8).toISOString()), group: '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <div className="space-y-3">
      <Field label="Label"><Input value={f.label} onChange={set('label')} placeholder="Delhi → Mandi · Bus 2" /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Mode"><Select value={f.mode} onChange={set('mode')}><option>train</option><option>bus</option><option>flight</option></Select></Field><Field label="Number / name"><Input value={f.number} onChange={set('number')} /></Field></div>
      <div className="grid grid-cols-2 gap-3"><Field label="From"><Input value={f.origin} onChange={set('origin')} /></Field><Field label="To"><Input value={f.destination} onChange={set('destination')} /></Field></div>
      <div className="grid grid-cols-2 gap-3"><Field label="Departure"><Input type="datetime-local" value={f.dep} onChange={set('dep')} /></Field><Field label="Arrival"><Input type="datetime-local" value={f.arr} onChange={set('arr')} /></Field></div>
      <Field label="Group (blank = everyone)"><Input value={f.group} onChange={set('group')} placeholder="Bus 2" /></Field>
      <Btn className="w-full" size="lg" disabled={!f.label || !f.origin || !f.destination || !f.dep || !f.arr || f.arr < f.dep} onClick={() => onSave({ id: uid(), label: f.label, mode: f.mode as TravelLeg['mode'], number: f.number, origin: f.origin, destination: f.destination, departure: new Date(f.dep).toISOString(), arrival: new Date(f.arr).toISOString(), group_name: f.group || null, status: 'scheduled' })}>Save leg</Btn>
    </div>
  );
}

function TicketForm({ legs, uploadFile, onSave }: { legs: TravelLeg[]; uploadFile: ReturnType<typeof useStore>['uploadFile']; onSave: (t: import('@/lib/types').Ticket) => void }) {
  const { db, toast } = useStore();
  const [q, setQ] = useState('');
  const [user, setUser] = useState('');
  const [leg, setLeg] = useState(legs[0]?.id ?? '');
  const [f, setF] = useState({ pnr: '', coach: '', seat: '' });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const matches = db.profiles.filter((p) => q && p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 5);
  const chosen = db.profiles.find((p) => p.id === user);
  return (
    <div className="space-y-3">
      <Field label="Member">
        {chosen ? <div className="flex items-center gap-2 rounded-2xl bg-white/10 p-2"><Avatar name={chosen.name} hue={chosen.avatar_hue} size={30} /><span className="flex-1 font-semibold">{chosen.name}</span><button className="text-xs text-white/50" onClick={() => setUser('')}>change</button></div>
          : <div className="relative"><Search size={15} className="absolute left-3 top-3.5 text-white/40" /><Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name…" />
            {matches.length > 0 && <div className="mt-1 overflow-hidden rounded-2xl bg-white/10">{matches.map((p) => <button key={p.id} onClick={() => setUser(p.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/10"><Avatar name={p.name} hue={p.avatar_hue} size={26} />{p.name}</button>)}</div>}</div>}
      </Field>
      <Field label="Journey leg"><Select value={leg} onChange={(e) => setLeg(e.target.value)}>{legs.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field>
      <div className="grid grid-cols-3 gap-3"><Field label="PNR"><Input value={f.pnr} onChange={(e) => setF({ ...f, pnr: e.target.value })} /></Field><Field label="Coach"><Input value={f.coach} onChange={(e) => setF({ ...f, coach: e.target.value })} /></Field><Field label="Seat"><Input value={f.seat} onChange={(e) => setF({ ...f, seat: e.target.value })} /></Field></div>
      <Field label="Ticket PDF / image (private)"><input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1 file:text-white" /></Field>
      <Btn className="w-full" size="lg" disabled={!user || !leg || busy} onClick={async () => {
        setBusy(true);
        try {
          const up = file ? await uploadFile('tickets', user, file) : null;
          // one ticket per member per journey: assigning again corrects it, keeping what was left blank
          const old = db.tickets.find((t) => t.user_id === user && t.leg_id === leg);
          onSave({ id: old?.id ?? uid(), user_id: user, leg_id: leg, pnr: f.pnr || old?.pnr || '', coach: f.coach || old?.coach || '', seat: f.seat || old?.seat || '', file_path: up?.path ?? old?.file_path ?? null });
        }
        catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
      }}>Assign ticket</Btn>
    </div>
  );
}
