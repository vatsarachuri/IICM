'use client';
import React, { useMemo, useState } from 'react';
import { Bell, Bus, Check, Copy, Download, LogOut, Megaphone, MessageCircle, PackageSearch, Phone, Plus, RotateCcw, Search, Send, Upload, UserCog } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, download, fmtDT, parseCSV, relTime, sessionApplies, toCSV, uid, visibleAnnouncements } from '@/lib/utils';
import { ensurePermission, showNotif } from '@/lib/notify';
import type { LostFound, Perm, Profile, Role } from '@/lib/types';
import { Avatar, Btn, Card, Chip, Empty, Field, Header, Input, Modal, Pills, Select, Textarea, Toggle } from './ui';
import { FileButton } from './Tickets';
import { NAV, Screen } from './Shell';

/* ------------------------------ More hub ------------------------------ */
export function MoreHub({ go }: { go: (s: Screen) => void }) {
  const { me, isStaff, isHost, db } = useStore();
  const items = NAV.filter((n) => !n.main && (!n.staff || isStaff) && (!n.host || isHost));
  const urgent = me ? visibleAnnouncements(db.announcements, me).filter((a) => a.priority === 'urgent').length : 0;
  return (
    <div>
      <Header title="More" sub="Everything else in your contingent toolkit" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {items.map((n) => (
          <button key={n.id} onClick={() => go(n.id)} className="tap lift glass group relative overflow-hidden rounded-3xl p-5 text-left">
            <span className="relative grid h-12 w-12 place-items-center rounded-2xl" style={{ background: `${n.color}26`, color: n.color }}>{n.icon}</span>
            <div className="relative mt-4 font-display text-lg font-semibold">{n.label}</div>
            {n.id === 'notices' && urgent > 0 && <Chip color="#ff3b00" className="relative mt-1">{urgent} urgent</Chip>}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- Announcements ----------------------------- */
export function Notices() {
  const { me: meMaybe, db, can, upsert, remove, log, toast } = useStore();
  const me = meMaybe as Profile;
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', body: '', priority: 'normal', club: '' });
  const list = visibleAnnouncements(db.announcements, me);
  const post = () => {
    upsert('announcements', { id: uid(), title: f.title.trim(), body: f.body.trim(), priority: f.priority as 'normal' | 'urgent', club_id: f.club || null, created_by: me.id, created_at: new Date().toISOString() });
    log('announcement.post', f.title); toast('Announcement published'); setOpen(false); setF({ title: '', body: '', priority: 'normal', club: '' });
  };
  return (
    <div>
      <Header title="Announcements" sub="Official updates from your leaders" right={can('announce') ? <Btn onClick={() => setOpen(true)} icon={<Plus size={16} />}>Post</Btn> : undefined} />
      {list.length === 0 ? <Empty icon={<Megaphone size={26} />} title="All quiet" hint="Nothing posted yet." /> : (
        <div className="space-y-3">
          {list.map((a) => {
            const by = db.profiles.find((p) => p.id === a.created_by); const club = db.clubs.find((c) => c.id === a.club_id);
            return (
              <Card key={a.id} className={cx('relative overflow-hidden p-5', a.priority === 'urgent' && 'border-neon-red/40')}>
                {a.priority === 'urgent' && <span className="absolute inset-y-0 left-0 w-1.5 bg-neon-red" />}
                <div className="flex flex-wrap items-center gap-2">{a.priority === 'urgent' && <Chip color="#ff3b00" solid>URGENT</Chip>}{club && <Chip color={club.color}>{club.name} only</Chip>}<span className="ml-auto text-[11px] text-white/35">{relTime(a.created_at)}</span></div>
                <h3 className="mt-2 font-display text-xl font-semibold">{a.title}</h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-white/65">{a.body}</p>
                <div className="mt-3 flex items-center justify-between text-xs text-white/40"><span className="flex items-center gap-2">{by && <Avatar name={by.name} hue={by.avatar_hue} size={22} />}{by?.name}</span>
                  {can('announce') && <button onClick={() => { remove('announcements', a.id); log('announcement.delete', a.title); }} className="hover:text-neon-red">Delete</button>}</div>
              </Card>
            );
          })}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New announcement">
        <div className="space-y-3">
          <Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Message"><Textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Priority"><Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option value="normal">Normal</option><option value="urgent">Urgent</option></Select></Field>
            <Field label="Audience"><Select value={f.club} onChange={(e) => setF({ ...f, club: e.target.value })}><option value="">Everyone</option>{db.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          </div>
          <Btn className="w-full" size="lg" disabled={!f.title.trim()} onClick={post} icon={<Send size={16} />}>Publish</Btn>
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------ Lost & found ------------------------------ */
export function LostFoundScreen() {
  const { me: meMaybe, db, isHost, upsert, uploadFile, log, toast } = useStore();
  const me = meMaybe as Profile;
  const [tab, setTab] = useState<'lost' | 'found' | 'resolved'>('lost');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ kind: 'lost', title: '', description: '', location: '' });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const list = db.lost_found.filter((x) => (tab === 'resolved' ? x.resolved : !x.resolved && x.kind === tab)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const save = async () => {
    setBusy(true);
    try {
      const up = file ? await uploadFile('lostfound', me.id, file) : null;
      upsert('lost_found', { id: uid(), kind: f.kind as 'lost' | 'found', title: f.title.trim(), description: f.description, location: f.location, photo_path: up?.path ?? null, reported_by: me.id, created_at: new Date().toISOString(), resolved: false });
      toast('Reported — everyone can see it'); setOpen(false); setF({ kind: 'lost', title: '', description: '', location: '' }); setFile(null);
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  return (
    <div>
      <Header title="Lost & Found" sub="Help the contingent get their stuff back" right={<Btn onClick={() => setOpen(true)} icon={<Plus size={16} />}>Report</Btn>} />
      <Pills className="mb-4" value={tab} onChange={setTab} items={[{ id: 'lost', label: 'Lost' }, { id: 'found', label: 'Found' }, { id: 'resolved', label: 'Resolved' }]} />
      {list.length === 0 ? <Empty icon={<PackageSearch size={26} />} title="Nothing here" hint="Report a lost or found item to help others." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((x: LostFound) => {
            const by = db.profiles.find((p) => p.id === x.reported_by);
            return (
              <Card key={x.id} className="p-4">
                <div className="flex items-center justify-between"><Chip color={x.kind === 'lost' ? '#ff8a1f' : '#ff6a00'}>{x.kind.toUpperCase()}</Chip><span className="text-[11px] text-white/35">{relTime(x.created_at)}</span></div>
                <div className="mt-2 font-display text-lg font-semibold">{x.title}</div>
                <p className="text-sm text-white/55">{x.description}</p>
                <div className="mt-1 text-xs text-white/40">{x.location || 'Unknown'} · {by?.name}{by?.phone && <> · <a className="text-neon-cyan" href={`tel:${by.phone}`}>call</a></>}</div>
                <div className="mt-3 flex gap-2">{x.photo_path && <FileButton bucket="lostfound" path={x.photo_path} label="Photo" />}
                  {(x.reported_by === me.id || isHost) && !x.resolved && <Btn size="sm" variant="lime" icon={<Check size={14} />} onClick={() => { upsert('lost_found', { ...x, resolved: true }); log('lostfound.resolve', x.title); }}>Mark resolved</Btn>}</div>
              </Card>
            );
          })}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Report an item">
        <div className="space-y-3">
          <Pills value={f.kind as 'lost' | 'found'} onChange={(v) => setF({ ...f, kind: v })} items={[{ id: 'lost', label: 'I lost something' }, { id: 'found', label: 'I found something' }]} />
          <Field label="Item"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Details"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field label="Where"><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
          <Field label="Photo (optional)"><input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1 file:text-white" /></Field>
          <Btn className="w-full" size="lg" disabled={!f.title.trim() || busy} onClick={save}>Post</Btn>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------------- People --------------------------------- */
const PERMS: { id: Perm; label: string }[] = [
  { id: 'attendance', label: 'Attendance' }, { id: 'travel', label: 'Travel & tickets' }, { id: 'contentions', label: 'Review contentions / SOS' },
  { id: 'announce', label: 'Announcements' }, { id: 'meeting_points', label: 'Common points' }, { id: 'events', label: 'Schedule / events' }, { id: 'people', label: 'People & invites' },
];
const ROLE_C: Record<Role, string> = { host: '#ffa040', poc: '#ff8a1f', club_coordinator: '#ff6a00', participant: '#8a8a8a' };

export function People() {
  const { db, isHost, can, upsert, log, toast, importRoster } = useStore();
  const [q, setQ] = useState('');
  const [club, setClub] = useState('all');
  const [edit, setEdit] = useState<string | null>(null);
  const [imp, setImp] = useState(false);
  const canPeople = can('people');
  const list = useMemo(() => db.profiles.filter((p) => (club === 'all' || p.club_id === club) && (!q || p.name.toLowerCase().includes(q.toLowerCase()))), [db.profiles, club, q]);
  const sel = db.profiles.find((p) => p.id === edit) || null;
  const exportCSV = () => download('roster.csv', toCSV([['Name', 'Email', 'Phone', 'Club', 'Bus', 'Role', 'Invite code', 'Joined'], ...db.profiles.map((p) => [p.name, p.email, p.phone, db.clubs.find((c) => c.id === p.club_id)?.name, p.bus, p.role, db.invites.find((i) => i.profile_id === p.id)?.code, p.claimed ? 'yes' : 'no'])]), 'text/csv');

  return (
    <div>
      <Header title="People" sub={`${db.profiles.length} members · ${db.profiles.filter((p) => p.claimed).length} joined`}
        right={<div className="flex gap-2"><Btn size="sm" variant="ghost" icon={<Download size={14} />} onClick={exportCSV}>CSV</Btn>{canPeople && <Btn size="sm" icon={<Upload size={14} />} onClick={() => setImp(true)}>Import</Btn>}</div>} />
      <div className="mb-3 relative"><Search size={15} className="absolute left-3 top-3.5 text-white/40" /><Input className="pl-9" placeholder="Search name…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="scroll-x mb-4">
        <button onClick={() => setClub('all')} className={cx('shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold', club === 'all' ? 'bg-white text-ink-950' : 'bg-white/10 text-white/60')}>All · {db.profiles.length}</button>
        {db.clubs.map((c) => <button key={c.id} onClick={() => setClub(c.id)} className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold" style={{ background: club === c.id ? c.color : `${c.color}22`, color: club === c.id ? '#000000' : c.color }}>{c.name} · {db.profiles.filter((p) => p.club_id === c.id).length}</button>)}
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {list.slice(0, 120).map((p) => {
          const c = db.clubs.find((x) => x.id === p.club_id);
          return (
            <button key={p.id} disabled={!canPeople} onClick={() => setEdit(p.id)} className="tap glass flex items-center gap-3 rounded-2xl p-3 text-left">
              <Avatar name={p.name} hue={p.avatar_hue} size={42} ring={ROLE_C[p.role] !== '#8a8a8a' ? ROLE_C[p.role] : undefined} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{p.name}</div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">{c && <span style={{ color: c.color }}>{c.name}</span>}{p.bus && <span className="text-white/40">· {p.bus}</span>}{p.role !== 'participant' && <Chip color={ROLE_C[p.role]} className="capitalize">{p.role.replace('_', ' ')}</Chip>}{!p.claimed && <Chip color="#ff3b00">not joined</Chip>}</div>
              </div>
              {p.phone && <a href={`tel:${p.phone}`} onClick={(e) => e.stopPropagation()} className="tap grid h-9 w-9 place-items-center rounded-full bg-white/10 text-neon-lime"><Phone size={15} /></a>}
            </button>
          );
        })}
      </div>
      {list.length > 120 && <p className="mt-3 text-center text-xs text-white/40">Showing 120 of {list.length} — refine your search.</p>}

      <Modal open={!!sel} onClose={() => setEdit(null)} title={sel?.name}>{sel && <PersonEditor key={sel.id} p={sel} isHost={isHost} onSave={(np) => { upsert('profiles', np); log('person.update', `${np.name} → ${np.role} [${np.perms.join(',')}]`); toast('Saved'); setEdit(null); }} />}</Modal>
      <Modal open={imp} onClose={() => setImp(false)} title="Import roster" wide><ImportRoster onImport={importRoster} /></Modal>
    </div>
  );
}

function PersonEditor({ p, isHost, onSave }: { p: Profile; isHost: boolean; onSave: (p: Profile) => void }) {
  const { me, db, toast } = useStore();
  const [f, setF] = useState<Profile>(p);
  const digits = (p.phone ?? '').replace(/\D/g, '');
  const inv = db.invites.find((i) => i.profile_id === p.id);
  const wa = inv ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(`Hi ${p.name.split(' ')[0]}! Join the IIT Dharwad contingent app (ContingentOS). Your invite code: ${inv.code}`)}` : '';
  return (
    <div className="space-y-3">
      {inv && (
        <div className="flex items-center justify-between rounded-2xl bg-white/[.07] p-3">
          <div><div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">Invite code</div><div className="font-mono text-xl tracking-widest">{inv.code}</div></div>
          <div className="flex gap-2"><Btn size="sm" variant="soft" icon={<Copy size={14} />} onClick={() => { navigator.clipboard?.writeText(inv.code); toast('Copied'); }} />
            {p.phone && <a href={wa} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-1.5 rounded bg-[#ff6a00] px-3 py-1.5 text-xs font-bold uppercase text-black"><MessageCircle size={14} />WhatsApp</a>}</div>
        </div>)}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Club"><Select value={f.club_id ?? ''} onChange={(e) => setF({ ...f, club_id: e.target.value || null })}><option value="">—</option>{db.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Bus"><Input value={f.bus ?? ''} onChange={(e) => setF({ ...f, bus: e.target.value || null })} placeholder="Bus 1" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone"><Input value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value || null })} /></Field>
        <Field label="Email"><Input value={f.email ?? ''} onChange={(e) => setF({ ...f, email: e.target.value || null })} /></Field>
      </div>
      {isHost ? (
        <>
          <Field label="Role" hint={p.id === me?.id ? 'You cannot change your own role.' : undefined}><Select disabled={p.id === me?.id} value={f.role} onChange={(e) => {
            const role = e.target.value as Role;
            setF({ ...f, role, perms: role === 'club_coordinator' && !f.perms.includes('attendance') ? [...f.perms, 'attendance'] : f.perms });
          }}><option value="participant">Participant</option><option value="club_coordinator">Club coordinator</option><option value="poc">POC</option><option value="host">Host</option></Select></Field>
          {f.role !== 'participant' && (
            <div className="space-y-2 rounded-2xl bg-white/[.05] p-3"><div className="flex items-center gap-2 text-sm font-semibold"><UserCog size={15} /> Permissions {f.role === 'host' && <span className="text-xs font-normal text-white/40">(host has all)</span>}</div>
              {PERMS.map((x) => (<div key={x.id} className="flex items-center justify-between text-sm"><span>{x.label}</span><Toggle on={f.perms.includes(x.id) || f.role === 'host'} onChange={(v) => setF({ ...f, perms: v ? [...f.perms, x.id] : f.perms.filter((y) => y !== x.id) })} /></div>))}</div>)}
        </>
      ) : <p className="text-xs text-white/40">Only the host can change roles and permissions.</p>}
      {/* permissions are checked on their own, so a demoted POC must lose them */}
      <Btn className="w-full" size="lg" onClick={() => onSave(isHost && f.role === 'participant' ? { ...f, perms: [] } : f)}>Save</Btn>
    </div>
  );
}

function ImportRoster({ onImport }: { onImport: (rows: { name: string; email: string; phone: string; club: string; bus: string }[]) => Promise<{ name: string; code: string }[]> }) {
  const { toast } = useStore();
  const [txt, setTxt] = useState('');
  const [out, setOut] = useState<{ name: string; code: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = parseCSV(txt).filter((r) => r[0] && r[0].toLowerCase() !== 'name').map((r) => ({ name: r[0], email: r[1] ?? '', phone: r[2] ?? '', club: r[3] ?? '', bus: r[4] ?? '' }));
  if (out) return (
    <div className="space-y-3">
      <p className="text-sm text-neon-lime">{out.length} invites created. Share each code privately (WhatsApp / email).</p>
      <div className="max-h-72 overflow-y-auto rounded-2xl bg-white/[.06] p-2 font-mono text-sm">{out.map((o) => <div key={o.code} className="flex justify-between px-2 py-1"><span>{o.name}</span><span className="text-neon-cyan">{o.code}</span></div>)}</div>
      <Btn className="w-full" variant="cool" icon={<Download size={16} />} onClick={() => download('new-invites.csv', toCSV([['Name', 'Invite code'], ...out.map((o) => [o.name, o.code])]), 'text/csv')}>Download invite list</Btn>
    </div>);
  return (
    <div className="space-y-3">
      <p className="text-sm text-white/55">Paste CSV rows: <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">name, email, phone, club, bus</code> (club must match an existing club name). The email is used to verify login.</p>
      <Textarea className="font-mono text-xs !min-h-[180px]" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={'Aarav Sharma, aarav@iitdh.ac.in, +919876543210, Udghosh, Bus 1'} />
      <Btn className="w-full" size="lg" disabled={!rows.length || busy} onClick={async () => { setBusy(true); try { setOut(await onImport(rows)); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); } }}>Import {rows.length} members</Btn>
    </div>
  );
}

/* ---------------------------------- Audit ---------------------------------- */
export function Audit() {
  const { db } = useStore();
  const [q, setQ] = useState('');
  const list = [...db.audit_logs].sort((a, b) => b.created_at.localeCompare(a.created_at)).filter((l) => !q || `${l.action} ${l.detail}`.toLowerCase().includes(q.toLowerCase())).slice(0, 200);
  return (
    <div>
      <Header title="Audit log" sub="Every administrative action, recorded" />
      <Input className="mb-4" placeholder="Filter (e.g. attendance, ticket, contention)…" value={q} onChange={(e) => setQ(e.target.value)} />
      <Card className="divide-y divide-white/5 p-1">
        {list.map((l) => { const a = db.profiles.find((p) => p.id === l.actor_id); return (
          <div key={l.id} className="flex items-start gap-3 px-3 py-2.5">
            {a ? <Avatar name={a.name} hue={a.avatar_hue} size={30} /> : <span className="h-[30px] w-[30px]" />}
            <div className="min-w-0 flex-1"><div className="text-sm"><Chip color="#ff8a1f">{l.action}</Chip> <span className="text-white/70">{l.detail}</span></div><div className="mt-0.5 text-[11px] text-white/35">{a?.name} · {fmtDT(l.created_at)}</div></div>
          </div>); })}
        {list.length === 0 && <div className="p-6 text-center text-sm text-white/40">No entries.</div>}
      </Card>
    </div>
  );
}

/* ----------------------------------- Me ----------------------------------- */
export function Me() {
  const { me: meMaybe, db, cloud, signOut, resetDemo, demoLogin, toast } = useStore();
  const me = meMaybe as Profile;
  const [perm, setPerm] = useState<string>(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const club = db.clubs.find((c) => c.id === me.club_id);
  const rows = db.attendance.filter((a) => a.user_id === me.id);
  const expected = db.att_sessions.filter((s) => sessionApplies(s, me) || rows.some((r) => r.session_id === s.id));
  const pct = expected.length ? Math.round((rows.filter((r) => r.status === 'present').length / expected.length) * 100) : 0;
  const eventsN = db.event_participants.filter((p) => p.user_id === me.id).length;
  const demoUsers = [db.profiles.find((p) => p.role === 'host'), db.profiles.find((p) => p.role === 'poc' && p.perms.includes('travel')), db.profiles.find((p) => p.role === 'poc' && p.perms.includes('contentions')), db.profiles.find((p) => p.role === 'club_coordinator' && p.club_id === db.clubs[1]?.id), db.profiles.find((p) => p.role === 'participant')].filter(Boolean) as Profile[];

  return (
    <div className="space-y-5">
      <Header title="Profile" />
      <Card className="relative overflow-hidden p-6 text-center" glow="violet">
        <div className="relative flex flex-col items-center"><Avatar name={me.name} hue={me.avatar_hue} size={84} ring="#ff6a00" />
          <div className="mt-3 font-display text-2xl font-bold">{me.name}</div><div className="text-sm text-white/50">{me.email}</div>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">{club && <Chip color={club.color}>{club.name}</Chip>}<Chip color={ROLE_C[me.role]} className="capitalize">{me.role.replace('_', ' ')}</Chip>{me.bus && <Chip color="#ff8a1f"><Bus size={11} />{me.bus}</Chip>}</div>
          <div className="mt-5 grid w-full grid-cols-3 gap-3">{[['Events', eventsN], ['Tickets', db.tickets.filter((t) => t.user_id === me.id).length], ['Attendance', `${pct}%`]].map(([k, v]) => <div key={k as string} className="rounded-2xl bg-white/[.07] py-3"><div className="font-display text-2xl font-bold">{v}</div><div className="text-[11px] text-white/45">{k}</div></div>)}</div>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-2 font-display font-semibold"><Bell size={18} className="text-neon-pink" /> Reminders</div>
        <p className="text-sm text-white/55">You&apos;ll be nudged 24 h, 2 h and 30 min before reporting time for every event you take part in. On iPhone, add this app to your Home Screen first.</p>
        <div className="flex flex-wrap gap-2">
          <Btn variant={perm === 'granted' ? 'soft' : 'primary'} onClick={async () => { const r = await ensurePermission(); setPerm(r); toast(r === 'granted' ? 'Notifications enabled' : 'Permission not granted', r === 'granted' ? 'ok' : 'err'); }}>{perm === 'granted' ? 'Notifications on' : 'Enable notifications'}</Btn>
          <Btn variant="ghost" onClick={async () => { const ok = await showNotif('Test reminder', 'Reporting in 30 minutes — Opening Ceremony, Main Auditorium', 'test'); toast(ok ? 'Sent' : 'Enable notifications first', ok ? 'ok' : 'err'); }}>Send test</Btn>
        </div>
      </Card>

      {!cloud && (
        <Card className="space-y-3 p-5">
          <div className="font-display font-semibold text-neon-amber">Demo controls</div>
          <p className="text-sm text-white/55">Switch persona to preview each role&apos;s permissions.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{demoUsers.map((u) => <button key={u.id} onClick={() => { demoLogin(u.id); toast(`Now viewing as ${u.name}`, 'info'); }} className={cx('tap flex items-center gap-2 rounded-2xl p-2.5 text-left', u.id === me.id ? 'bg-white/15' : 'bg-white/[.06]')}><Avatar name={u.name} hue={u.avatar_hue} size={30} /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{u.name}</span><span className="text-[11px] capitalize text-white/45">{u.role.replace('_', ' ')}{u.perms.length ? ` · ${u.perms[0]}` : ''}</span></span></button>)}</div>
          <Btn variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={resetDemo}>Reset demo data</Btn>
        </Card>
      )}

      <Btn variant="ghost" className="w-full" onClick={signOut} icon={<LogOut size={16} />}>Sign out</Btn>
    </div>
  );
}

/* ------------------------------ Contacts ------------------------------ */
const LEADERSHIP_CONTACTS = [
  { name: 'Rachuri GSR Srivatsa (Vatsa)', role: 'Contingent Leader', phone: '+91 8688195424', email: 'cl.iitculturalmeet@iitdh.ac.in' },
  { name: 'D. Sudhakar', role: 'Contingent Leader', phone: '+91 90372 28517', email: 'cl.iitculturalmeet@iitdh.ac.in' },
  { name: 'Harshith Konda', role: 'General Secretary of Cultural Affairs', phone: '+91 77803 13600', email: 'gscult@iitdh.ac.in' },
];

const CLUB_SECRETARIES = [
  { name: 'Partha Sarathi Roy', role: 'UDGHOSH Secretary', phone: '+91 98635 10520', email: 'dramatics@iitdh.ac.in' },
  { name: 'Siddhant Pai', role: 'Rhapsody Secretary', phone: '+91 90286 52518', email: 'musicclub@iitdh.ac.in' },
  { name: 'Kamera Sucharitha', role: 'Sapphire Secretary', phone: '+91 93988 12629', email: 'sapphire.danceclub@iitdh.ac.in' },
  { name: 'D. Sudhakar', role: 'Eunoia Secretary', phone: '+91 90372 28517', email: 'literaryclub@iitdh.ac.in' },
  { name: 'K. Jaanakee Priya', role: 'Aesthetica Secretary', phone: '+91 86886 09632', email: 'finearts@iitdh.ac.in' },
  { name: 'Nirav Mittal', role: 'Quiz Secretary', phone: '+91 98780 34303', email: 'quizclub@iitdh.ac.in' },
  { name: 'Ayush Raj', role: 'PAF Secretary', phone: '+91 90067 77089', email: 'paf@iitdh.ac.in' },
];

export function Contacts() {
  const renderCard = (c: { name: string; role: string; phone: string; email: string }) => (
    <Card key={`${c.name}-${c.role}`} className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <div className="font-semibold">{c.name}</div>
        <div className="text-xs text-[#ff8a1f]">{c.role}</div>
        <div className="mt-1 text-xs text-white/55">{c.phone} · {c.email}</div>
      </div>
      <div className="flex gap-2">
        <a href={`tel:${c.phone.replace(/\s+/g, '')}`} className="tap inline-flex items-center gap-1.5 rounded-xl bg-[#ff6a00] px-3 py-2 text-xs font-bold text-black">
          <Phone size={14} /> Call
        </a>
        <a href={`mailto:${c.email}`} className="tap inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20">
          Email
        </a>
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <Header title="Contacts" sub="Contingent Leadership, General Secretary & Club Secretaries" />

      <section className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-white/45">Contingent Leadership & Cultural Affairs</div>
        {LEADERSHIP_CONTACTS.map(renderCard)}
      </section>

      <section className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-white/45">Club Secretaries</div>
        {CLUB_SECRETARIES.map(renderCard)}
      </section>

      <Card className="space-y-2 p-4 text-xs text-white/70">
        <div className="font-semibold uppercase tracking-wider text-[#ff8a1f]">Communication Hierarchy</div>
        <ul className="list-disc space-y-1 pl-4">
          <li><b>Club-specific queries:</b> Contact your respective Club Secretary.</li>
          <li><b>Travel, accommodation, and reimbursement:</b> Contact the Contingent Leader.</li>
          <li><b>Cultural affairs and institute-level coordination:</b> Contact the General Secretary of Cultural Affairs.</li>
          <li><b>Urgent matters and emergencies:</b> Immediately contact the Contingent Leader and inform the concerned Club Secretary.</li>
        </ul>
      </Card>
    </div>
  );
}
