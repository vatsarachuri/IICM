'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCheck, Download, Lock, Plus, QrCode, RefreshCw, Search, Unlock } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, countdown, download, fmtDT, randCode, sessionApplies, toCSV, uid } from '@/lib/utils';
import type { AttSession, AttStatus, Profile } from '@/lib/types';
import ScanButton from './QRScanner';
import { Avatar, Btn, Card, Chip, Empty, Field, Header, Input, Modal, Pills, Ring, Select } from './ui';

const ST: { id: AttStatus; label: string; color: string }[] = [
  { id: 'present', label: 'P', color: '#ff6a00' },
  { id: 'absent', label: 'A', color: '#ffffff' },
  { id: 'excused', label: 'E', color: '#8a8a8a' },
];

export default function Attendance({ initialCode, onCodeUsed }: { initialCode?: string; onCodeUsed?: () => void }) {
  const { me: meMaybe, db, isHost, can, upsert, upsertMany, markAttendance, checkIn, log, toast } = useStore();
  const me = meMaybe as Profile;
  const staff = can('attendance'); // the database only accepts writes from holders of this permission
  const fullScope = isHost;
  const allSessions = useMemo(() => [...db.att_sessions].sort((a, b) => b.created_at.localeCompare(a.created_at)), [db.att_sessions]);
  // other clubs' roll calls are none of a member's business (and must not count against them)
  const sessions = useMemo(
    () => allSessions.filter((s) => (staff && fullScope) || sessionApplies(s, me) || (!staff && db.attendance.some((a) => a.session_id === s.id && a.user_id === me.id))),
    [allSessions, staff, fullScope, me, db.attendance],
  );
  const [sid, setSid] = useState<string | null>(null);
  const [mode, setMode] = useState<'overall' | 'club'>('overall');
  const [club, setClub] = useState<string>('all');
  const [q, setQ] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [code, setCode] = useState(initialCode ?? '');
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  const session: AttSession | undefined = sessions.find((s) => s.id === sid) ?? sessions.find((s) => s.open) ?? sessions[0];
  const canManage = fullScope || (session?.scope === 'club' && session.club_id === me.club_id);

  // auto check-in from QR deep link
  const usedCode = useRef<string>();
  useEffect(() => {
    if (!initialCode || usedCode.current === initialCode) return;
    usedCode.current = initialCode;
    onCodeUsed?.(); // or coming back to this screen would check in (and overwrite a correction) again
    (async () => { const e = await checkIn(initialCode); if (e) toast(e, 'err'); else toast('Checked in — attendance marked'); setCode(''); })();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [initialCode]);

  const submit = async () => { setBusy(true); const e = await checkIn(code); setBusy(false); if (e) toast(e, 'err'); else { toast('Checked in — attendance marked'); setCode(''); } };

  // personal stats
  const myRows = db.attendance.filter((a) => a.user_id === me.id);
  const myPct = sessions.length ? (myRows.filter((r) => r.status === 'present').length / sessions.length) * 100 : 0;

  const stats = useMemo(() => {
    const m = new Map<string, { p: number; t: number }>();
    db.attendance.forEach((a) => { const s = m.get(a.user_id) ?? { p: 0, t: 0 }; s.t++; if (a.status === 'present') s.p++; m.set(a.user_id, s); });
    return m;
  }, [db.attendance]);

  const rowFor = useMemo(() => {
    const m = new Map<string, AttStatus>();
    if (session) db.attendance.filter((a) => a.session_id === session.id).forEach((a) => m.set(a.user_id, a.status));
    return m;
  }, [db.attendance, session]);

  const scoped = useMemo(() => {
    let list = db.profiles;
    if (!fullScope) list = list.filter((p) => p.club_id === me.club_id);
    if (session?.scope === 'club') list = list.filter((p) => p.club_id === session.club_id);
    return list;
  }, [db.profiles, fullScope, me.club_id, session]);

  const visible = scoped.filter((p) => (club === 'all' || p.club_id === club) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
  const counts = { present: 0, absent: 0, excused: 0, none: 0 };
  scoped.forEach((p) => { const s = rowFor.get(p.id); if (s) counts[s]++; else counts.none++; });
  const pct = scoped.length ? (counts.present / scoped.length) * 100 : 0;
  const exp = session?.expires_at ? countdown(session.expires_at) : null;
  const expired = !!exp?.past;
  const url = typeof window !== 'undefined' && session ? `${window.location.origin}/?checkin=${session.code}` : '';

  const mark = (p: Profile, status: AttStatus) => {
    if (!session) return;
    markAttendance(session.id, p.id, status);
    log('attendance.mark', `${p.name} → ${status} · ${session.title}`);
  };
  const bulk = (status: AttStatus) => {
    if (!session) return;
    const marked_at = new Date().toISOString();
    upsertMany('attendance', visible.filter((p) => rowFor.get(p.id) !== status).map((p) => ({
      id: db.attendance.find((a) => a.session_id === session.id && a.user_id === p.id)?.id ?? uid(),
      session_id: session.id, user_id: p.id, status, method: 'manual' as const, marked_by: me.id, marked_at,
    })));
    log('attendance.bulk', `${visible.length} → ${status} · ${session.title}`);
    toast(`Marked ${visible.length} as ${status}`);
  };
  const exportSession = () => {
    if (!session) return;
    const rows = [['Name', 'Club', 'Bus', 'Status', 'Method', 'Marked at']];
    scoped.forEach((p) => { const a = db.attendance.find((x) => x.session_id === session.id && x.user_id === p.id); rows.push([p.name, db.clubs.find((c) => c.id === p.club_id)?.name ?? '', p.bus ?? '', a?.status ?? 'unmarked', a?.method ?? '', a?.marked_at ?? '']); });
    download(`attendance-${session.title.replace(/\W+/g, '_')}.csv`, toCSV(rows), 'text/csv');
  };
  const exportAll = () => {
    const rows: string[][] = [['Name', 'Club', ...sessions.map((s) => s.title), 'Present %']];
    scoped.forEach((p) => {
      const expected = sessions.filter((s) => sessionApplies(s, p));
      const cells = sessions.map((s) => db.attendance.find((a) => a.session_id === s.id && a.user_id === p.id)?.status ?? (sessionApplies(s, p) ? '-' : 'n/a'));
      const present = expected.filter((s) => db.attendance.some((a) => a.session_id === s.id && a.user_id === p.id && a.status === 'present')).length;
      rows.push([p.name, db.clubs.find((c) => c.id === p.club_id)?.name ?? '', ...cells, String(Math.round((present / Math.max(1, expected.length)) * 100))]);
    });
    download('attendance-all-sessions.csv', toCSV(rows), 'text/csv');
  };

  // ------------ participant view ------------
  if (!staff) {
    return (
      <div className="space-y-5">
        <Header title="Check-in" sub="Mark your attendance and see your record" />
        <Card className="p-5" glow="lime">
          <div className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><QrCode className="text-neon-lime" size={20} /> Enter attendance code</div>
          <div className="flex gap-2">
            <Input value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="ABC123" className="text-center font-mono text-2xl tracking-[.4em]" />
          </div>
          <Btn variant="lime" size="lg" className="mt-3 w-full" disabled={busy || code.length < 4} onClick={submit} icon={<CheckCheck size={18} />}>Mark me present</Btn>
          <ScanButton className="mt-2 w-full" size="lg" />
          <p className="mt-3 text-xs text-white/40">Tip: scanning the QR with your phone camera opens this page and checks you in automatically.</p>
        </Card>
        <Card className="flex items-center gap-5 p-5">
          <Ring value={myPct} size={96} from="#ff6a00" to="#ff8a1f" />
          <div><div className="font-display text-lg font-semibold">Your attendance</div><div className="text-sm text-white/50">{myRows.filter((r) => r.status === 'present').length} of {sessions.length} roll calls</div></div>
        </Card>
        <div className="space-y-2">
          {sessions.map((s) => { const r = myRows.find((x) => x.session_id === s.id); const st = ST.find((x) => x.id === r?.status); return (
            <Card key={s.id} className="flex items-center justify-between p-3.5"><div><div className="font-semibold">{s.title}</div><div className="text-xs text-white/40">{fmtDT(s.created_at)}</div></div>
              {st ? <Chip color={st.color}>{st.id}{r?.method === 'qr' ? ' · QR' : ''}</Chip> : <Chip color="#8a8a8a">unmarked</Chip>}</Card>); })}
        </div>
      </div>
    );
  }

  // ------------ staff view ------------
  return (
    <div>
      <Header title="Attendance" sub={fullScope ? 'Whole contingent & club-wise' : `Your club · ${db.clubs.find((c) => c.id === me.club_id)?.name}`}
        right={<Btn size="sm" onClick={() => setNewOpen(true)} icon={<Plus size={15} />}>Session</Btn>} />

      {sessions.length === 0 ? (
        <Empty icon={<QrCode size={26} />} title="No attendance sessions yet" hint="Create a session, then show the QR or share the code." action={<Btn onClick={() => setNewOpen(true)}>Create session</Btn>} />
      ) : (
        <div className="space-y-4">
          <div className="scroll-x -mx-4 px-4 lg:mx-0 lg:px-0">
            {sessions.map((s) => (
              <button key={s.id} onClick={() => setSid(s.id)} className={cx('tap shrink-0 rounded-2xl px-4 py-2.5 text-left transition', session?.id === s.id ? 'bg-[#ff6a00] text-ink-950' : 'glass')}>
                <div className="text-sm font-bold">{s.title}</div>
                <div className={cx('text-[10px] font-semibold', session?.id === s.id ? 'text-ink-950/70' : 'text-white/40')}>{s.open ? '● OPEN' : 'closed'} · {s.scope === 'club' ? db.clubs.find((c) => c.id === s.club_id)?.name : 'All'}</div>
              </button>
            ))}
          </div>

          {session && (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[320px_minmax(0,1fr)]">
              <div className="space-y-4">
                <Card className="p-5 text-center" glow={session.open ? 'lime' : undefined}>
                  {session.open ? (
                    <>
                      {/* QR and code stay visible; only the session's managers may change them */}
                      <div className={cx('mx-auto w-fit rounded-3xl bg-white p-3', expired && 'opacity-30')}><QRCodeSVG value={url || session.code} size={190} level="M" bgColor="#ffffff" fgColor="#000000" /></div>
                      <div className="mt-4 font-mono text-4xl font-bold tracking-[.3em] text-neon-lime">{session.code}</div>
                      <div className="mt-1 text-xs text-white/50">{exp ? (expired ? 'Code expired — generate a new one' : `Expires in ${exp.m}m ${String(exp.s).padStart(2, '0')}s`) : 'No expiry'}</div>
                      {canManage && <div className="mt-4 flex gap-2">
                        <Btn size="sm" variant="soft" className="flex-1" icon={<RefreshCw size={14} />} onClick={() => { upsert('att_sessions', { ...session, code: randCode(6), expires_at: new Date(Date.now() + 15 * 6e4).toISOString() }); log('attendance.newcode', session.title); }}>New code (15m)</Btn>
                        <Btn size="sm" variant="ghost" className="flex-1" icon={<Lock size={14} />} onClick={() => { upsert('att_sessions', { ...session, open: false }); log('attendance.close', session.title); }}>Close</Btn>
                      </div>}
                    </>
                  ) : (
                    <div className="py-6"><Lock className="mx-auto mb-3 text-white/40" size={34} /><div className="font-semibold">Session closed</div>
                      {canManage && <Btn size="sm" className="mt-3" variant="soft" icon={<Unlock size={14} />} onClick={() => upsert('att_sessions', { ...session, open: true, code: randCode(6), expires_at: new Date(Date.now() + 15 * 6e4).toISOString() })}>Reopen with new code</Btn>}</div>
                  )}
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <Ring value={pct} size={92} from="#ff6a00" to="#ff8a1f" />
                    <div className="grid flex-1 grid-cols-2 gap-1.5 text-center text-xs">
                      {[['Present', counts.present, '#ff6a00'], ['Absent', counts.absent, '#ffffff'], ['Excused', counts.excused, '#8a8a8a'], ['Pending', counts.none, '#8a8a8a']].map(([l, v, c]) => (
                        <div key={l as string} className="rounded-xl bg-white/[.06] py-1.5"><div className="font-display text-lg font-bold" style={{ color: c as string }}>{v}</div><div className="text-white/45">{l}</div></div>))}
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2"><Btn size="sm" variant="ghost" className="flex-1" icon={<Download size={14} />} onClick={exportSession}>This session</Btn><Btn size="sm" variant="ghost" className="flex-1" icon={<Download size={14} />} onClick={exportAll}>All sessions</Btn></div>
                </Card>
              </div>

              <div className="space-y-4">
                {fullScope && <Pills value={mode} onChange={(v) => { setMode(v); if (v === 'overall') setClub('all'); }} items={[{ id: 'overall', label: 'Overall contingent' }, { id: 'club', label: 'Club-wise' }]} />}

                {mode === 'club' && fullScope && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {db.clubs.map((c) => {
                      const mem = scoped.filter((p) => p.club_id === c.id); const pr = mem.filter((p) => rowFor.get(p.id) === 'present').length; const v = mem.length ? (pr / mem.length) * 100 : 0;
                      return (
                        <button key={c.id} onClick={() => setClub(club === c.id ? 'all' : c.id)} className={cx('tap lift glass rounded-3xl p-3 text-center', club === c.id && 'ring-2')} style={club === c.id ? { boxShadow: `0 0 0 2px ${c.color}` } : undefined}>
                          <div className="flex justify-center"><Ring value={v} size={64} stroke={7} from={c.color} to="#fff"><span className="text-xs font-bold">{Math.round(v)}%</span></Ring></div>
                          <div className="mt-1.5 text-sm font-semibold">{c.name}</div><div className="text-[11px] text-white/40">{pr}/{mem.length}</div>
                        </button>);
                    })}
                  </div>
                )}

                <Card className="p-3">
                  <div className="mb-3 flex gap-2">
                    <div className="relative flex-1"><Search size={15} className="absolute left-3 top-3.5 text-white/40" /><Input className="pl-9" placeholder={`Search ${scoped.length} members…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
                    <Btn size="sm" variant="lime" onClick={() => bulk('present')} icon={<CheckCheck size={14} />}>All P</Btn>
                  </div>
                  <div className="max-h-[560px] space-y-1 overflow-y-auto pr-1">
                    {visible.map((p) => {
                      const cur = rowFor.get(p.id); const s = stats.get(p.id); const c = db.clubs.find((x) => x.id === p.club_id);
                      return (
                        <div key={p.id} className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-white/[.05]">
                          <Avatar name={p.name} hue={p.avatar_hue} size={34} />
                          <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{p.name}</div><div className="truncate text-[11px] text-white/40"><span style={{ color: c?.color }}>{c?.name}</span> · {p.bus} · {s ? `${s.p}/${s.t}` : '–'} roll calls</div></div>
                          <div className="flex gap-1">
                            {ST.map((x) => (
                              <button key={x.id} onClick={() => mark(p, x.id)} aria-label={x.id}
                                className="tap grid h-8 w-8 place-items-center rounded-xl text-xs font-bold transition"
                                style={cur === x.id ? { background: x.color, color: '#000000' } : { background: 'rgba(255,255,255,.07)', color: 'rgba(255,255,255,.5)' }}>{x.label}</button>))}
                          </div>
                        </div>);
                    })}
                    {visible.length === 0 && <div className="py-8 text-center text-sm text-white/40">No members match.</div>}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="New attendance session">
        <NewSession fullScope={fullScope} myClub={me.club_id} onCreate={(s) => { upsert('att_sessions', { ...s, created_by: me.id }); upsert('announcements', { id: uid(), title: `Attendance call: ${s.title}`, body: `New attendance session is live (code: ${s.code}). POCs please mark your club members.`, priority: 'urgent', club_id: s.scope === 'club' ? s.club_id : null, created_by: me.id, created_at: new Date().toISOString() }); log('attendance.session', s.title); setSid(s.id); setNewOpen(false); toast('Session live — POCs notified'); }} />
      </Modal>
    </div>
  );
}

function NewSession({ fullScope, myClub, onCreate }: { fullScope: boolean; myClub: string | null; onCreate: (s: AttSession) => void }) {
  const { db } = useStore();
  const [title, setTitle] = useState('');
  const [scope, setScope] = useState<'all' | 'club'>(fullScope ? 'all' : 'club');
  const [club, setClub] = useState(myClub ?? db.clubs[0]?.id ?? '');
  const [event, setEvent] = useState('');
  const [mins, setMins] = useState(15);
  return (
    <div className="space-y-3">
      <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Delhi arrival roll call" /></Field>
      <Field label="Linked event (optional)"><Select value={event} onChange={(e) => { setEvent(e.target.value); const ev = db.events.find((x) => x.id === e.target.value); if (ev && !title) setTitle(`${ev.title} · reporting`); }}><option value="">None</option>{db.events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</Select></Field>
      {fullScope ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Scope"><Select value={scope} onChange={(e) => setScope(e.target.value as 'all' | 'club')}><option value="all">Whole contingent</option><option value="club">Single club</option></Select></Field>
          {scope === 'club' && <Field label="Club"><Select value={club} onChange={(e) => setClub(e.target.value)}>{db.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        </div>
      ) : <Chip color="#ff6a00">Club session · {db.clubs.find((c) => c.id === myClub)?.name}</Chip>}
      <Field label="QR / code valid for"><Select value={mins} onChange={(e) => setMins(Number(e.target.value))}>{[5, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</Select></Field>
      <Btn variant="lime" size="lg" className="w-full" disabled={!title.trim()} onClick={() => onCreate({
        id: uid(), title: title.trim(), event_id: event || null, scope, club_id: scope === 'club' ? club : null, created_by: '',
        created_at: new Date().toISOString(), code: randCode(6), expires_at: new Date(Date.now() + mins * 6e4).toISOString(), open: true,
      })}>Start session</Btn>
    </div>
  );
}
