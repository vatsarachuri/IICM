'use client';
import dynamic from 'next/dynamic';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Crosshair, Eye, EyeOff, Flag, Navigation, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, fmtDist, fmtTime, haversine, mapsDir, relTime, toLocalInput, uid } from '@/lib/utils';
import { CITIES, cityOf } from '@/lib/geo';
import type { Profile } from '@/lib/types';
import { Avatar, Btn, Card, Chip, Field, Header, Input, Modal, Select, Textarea, Toggle } from './ui';
import type { Fly, Pin } from './MapCanvas';

const MapCanvas = dynamic(() => import('./MapCanvas'), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-white/40">Loading map…</div> });

const DURATIONS = [{ h: 1, l: '1 hour' }, { h: 4, l: '4 hours' }, { h: 12, l: '12 hours' }, { h: 24, l: '24 hours' }];

export default function MapScreen() {
  const { me: meMaybe, db, can, upsert, remove, log, toast, isStaff } = useStore();
  const me = meMaybe as Profile;
  const [fly, setFly] = useState<Fly | null>(null);
  const [city, setCity] = useState('mandi');
  const [club, setClub] = useState('all');
  const [dur, setDur] = useState(4);
  const [pick, setPick] = useState(false);
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [form, setForm] = useState({ name: '', desc: '', deadline: toLocalInput(new Date(Date.now() + 36e5 * 3).toISOString()), landmark: '' });
  const [showMembers, setShowMembers] = useState(true);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const watch = useRef<number | null>(null);
  const lastSent = useRef(0);
  const canMeet = can('meeting_points');
  const now = Date.now();

  const myLoc = db.locations.find((l) => l.id === me.id && new Date(l.expires_at).getTime() > now) || null;
  const sharing = !!myLoc;
  const live = db.locations.filter((l) => new Date(l.expires_at).getTime() > now);

  const flyTo = (id: string) => { const c = CITIES.find((x) => x.id === id)!; setCity(id); setFly({ lat: c.center[0], lng: c.center[1], zoom: c.zoom, key: Date.now() }); };
  useEffect(() => { flyTo('mandi'); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  // ---- location sharing ----
  const saveLoc = (lat: number, lng: number, hours = dur) => {
    upsert('locations', { id: me.id, lat, lng, updated_at: new Date().toISOString(), expires_at: new Date(Date.now() + hours * 36e5).toISOString() });
  };
  const stopWatch = () => { if (watch.current !== null) { navigator.geolocation.clearWatch(watch.current); watch.current = null; } };
  const startSharing = () => {
    if (!('geolocation' in navigator)) {
      toast('GPS unavailable on this device/browser', 'err');
      return;
    }
    stopWatch();
    watch.current = navigator.geolocation.watchPosition(
      (pos) => {
        setAccuracy(Math.round(pos.coords.accuracy));
        if (Date.now() - lastSent.current < 15000) return;
        lastSent.current = Date.now();
        const exp = dbExpiry();
        saveLoc(pos.coords.latitude, pos.coords.longitude, exp);
      },
      (err) => {
        stopWatch();
        toast(err.code === 1 ? 'Location permission denied — enable GPS to share' : 'GPS signal unavailable — move to an open area', 'err');
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    log('location.share', `${dur}h`);
    toast(`Sharing live GPS for ${dur}h — only the contingent can see you`);
  };
  // keep chosen duration reachable inside the watch callback
  const durRef = useRef(dur); durRef.current = dur;
  const dbExpiry = () => durRef.current;
  const stopSharing = () => { stopWatch(); remove('locations', me.id); toast('Location sharing stopped', 'info'); };
  useEffect(() => () => stopWatch(), []);

  // ---- pins ----
  const pins: Pin[] = useMemo(() => {
    const out: Pin[] = [];
    if (showMembers) live.forEach((l) => {
      const p = db.profiles.find((x) => x.id === l.id);
      if (!p) return;
      if (club !== 'all' && p.club_id !== club) return;
      const c = db.clubs.find((x) => x.id === p.club_id);
      out.push({ id: l.id, lat: l.lat, lng: l.lng, label: p.name, sub: `${c?.name ?? ''} · ${p.bus ?? ''} · ${relTime(l.updated_at)}`, color: l.id === me.id ? '#ffffff' : c?.color ?? '#ff6a00', kind: l.id === me.id ? 'me' : 'member', accuracy: l.id === me.id ? (accuracy ?? undefined) : undefined });
    });
    db.sos_alerts.filter((s) => !s.resolved && s.lat !== null && s.lng !== null).forEach((s) => {
      const p = db.profiles.find((x) => x.id === s.user_id);
      out.push({ id: `sos-${s.id}`, lat: s.lat!, lng: s.lng!, label: `SOS · ${p?.name ?? ''}`, sub: relTime(s.created_at), color: '#ff3b00', kind: 'sos' });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.locations, db.profiles, db.clubs, db.sos_alerts, club, showMembers, me.id]);

  const points = db.meeting_points.map((m) => ({ id: m.id, lat: m.lat, lng: m.lng, name: m.name, desc: m.description, when: m.deadline ? `Be there by ${fmtTime(m.deadline)}` : undefined }));

  // ---- distribution ----
  const dist = useMemo(() => {
    const m = new Map<string, number>();
    live.forEach((l) => {
      const c = cityOf(l.lat, l.lng);
      const near = haversine([l.lat, l.lng], c.center) < 80;
      const k = near ? c.name : 'En route';
      m.set(k, (m.get(k) ?? 0) + 1);
    });
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.locations]);

  const nearby = useMemo(() => {
    if (!myLoc) return [];
    return live.filter((l) => l.id !== me.id).map((l) => ({ l, km: haversine([myLoc.lat, myLoc.lng], [l.lat, l.lng]) })).sort((a, b) => a.km - b.km).slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.locations, myLoc?.lat, myLoc?.lng]);

  // ---- meeting point creation ----
  const cityObj = CITIES.find((c) => c.id === city)!;
  const onPick = (lat: number, lng: number) => { setPicked({ lat, lng }); setPick(false); };
  const saveMeet = () => {
    if (!picked || !form.name.trim()) return;
    const deadline = new Date(form.deadline).toISOString();
    upsert('meeting_points', { id: uid(), name: form.name.trim(), description: form.desc, lat: picked.lat, lng: picked.lng, city: cityOf(picked.lat, picked.lng).id, deadline, created_by: me.id, created_at: new Date().toISOString() });
    upsert('announcements', { id: uid(), title: `Common point: ${form.name.trim()}`, body: `Everyone gather at ${form.name.trim()} by ${fmtTime(deadline)}. ${form.desc} Open Live Map → Navigate.`, priority: 'urgent', club_id: null, created_by: me.id, created_at: new Date().toISOString() });
    log('meeting_point.create', form.name);
    toast('Common point published — contingent notified');
    setPicked(null); setForm({ name: '', desc: '', deadline: toLocalInput(new Date(Date.now() + 36e5 * 3).toISOString()), landmark: '' });
  };

  const sendSOS = () => {
    upsert('sos_alerts', { id: uid(), user_id: me.id, lat: myLoc?.lat ?? null, lng: myLoc?.lng ?? null, created_at: new Date().toISOString(), resolved: false });
    log('sos.raise', me.name);
    setSosOpen(false);
    toast('SOS sent to host & emergency POCs', 'err');
  };
  const activeSos = db.sos_alerts.filter((s) => !s.resolved);

  return (
    <div>
      <Header title="Live Map" sub={`${live.length} members sharing · ${db.meeting_points.length} common point${db.meeting_points.length === 1 ? '' : 's'}`}
        right={<Btn variant="danger" size="sm" icon={<ShieldAlert size={15} />} onClick={() => setSosOpen(true)}>SOS</Btn>} />

      <div className="scroll-x mb-3 -mx-4 px-4 lg:mx-0 lg:px-0">
        {CITIES.map((c) => (
          <button key={c.id} onClick={() => flyTo(c.id)} className={cx('tap shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition', city === c.id ? 'text-ink-950' : 'glass text-white/70')}
            style={city === c.id ? { background: c.color } : undefined}>
            {c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative h-[52dvh] min-h-[360px] overflow-hidden rounded-3xl border border-white/10 lg:h-[640px]">
          <MapCanvas pins={pins} points={points} fly={fly} pickMode={pick} picked={picked} onPick={onPick} />
          <button
            type="button"
            title="Center on my live GPS"
            onClick={() => {
              if (myLoc) {
                setFly({ lat: myLoc.lat, lng: myLoc.lng, zoom: 16, key: Date.now() });
              } else if ('geolocation' in navigator) {
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    setAccuracy(Math.round(pos.coords.accuracy));
                    setFly({ lat: pos.coords.latitude, lng: pos.coords.longitude, zoom: 16, key: Date.now() });
                  },
                  () => toast('Enable GPS/location permission to center on you', 'err'),
                  { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
                );
              } else {
                toast('GPS unavailable on this device/browser', 'err');
              }
            }}
            className="tap absolute bottom-8 right-3 z-[500] flex items-center gap-1.5 rounded-full bg-ink-900/90 px-3.5 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-white/15 backdrop-blur hover:bg-ink-800"
          >
            <Crosshair size={15} className="text-sky-400" /> My Location
          </button>
          {pick && (
            <div className="absolute inset-x-3 top-3 z-[500] flex items-center justify-between gap-2 rounded-2xl bg-neon-lime px-4 py-2.5 font-semibold text-ink-950 animate-slideUp">
              <span className="flex items-center gap-2 text-sm"><Crosshair size={16} /> Tap the map to drop the common point</span>
              <button onClick={() => setPick(false)}><X size={18} /></button>
            </div>
          )}
          <div className="absolute bottom-3 left-3 z-[500] flex gap-2">
            <button onClick={() => setShowMembers((v) => !v)} className="tap glass-strong flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold">{showMembers ? <Eye size={14} /> : <EyeOff size={14} />} Members</button>
          </div>
        </div>

        <div className="space-y-4">
          {/* sharing */}
          <Card className="p-4" glow={sharing ? 'lime' : undefined}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-display font-semibold">Share my location</div>
                <div className="text-xs text-white/50">{sharing ? `Visible until ${fmtTime(myLoc!.expires_at)}` : 'Off — nobody can see you'}</div>
              </div>
              <Toggle on={sharing} onChange={(v) => (v ? startSharing() : stopSharing())} label="Share location" />
            </div>
            {!sharing && (
              <div className="mt-3"><Field label="Auto-stop after"><Select value={dur} onChange={(e) => setDur(Number(e.target.value))}>{DURATIONS.map((d) => <option key={d.h} value={d.h}>{d.l}</option>)}</Select></Field></div>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-white/35">Opt-in only. Sharing auto-expires, and only signed-in contingent members can see it.</p>
          </Card>

          {/* host: add common point */}
          {canMeet && (
            <Btn variant="lime" className="w-full" size="lg" icon={<Flag size={18} />} onClick={() => { setPick(true); }}>Add common point</Btn>
          )}

          {/* where is everyone */}
          <Card className="p-4">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/45">Where is everyone</div>
            {dist.length === 0 && <p className="text-sm text-white/40">Nobody is sharing yet.</p>}
            <div className="flex flex-wrap gap-2">
              {dist.map(([k, n]) => (<span key={k} className="rounded-2xl bg-white/[.07] px-3 py-1.5 text-sm"><b className="font-display">{n}</b> <span className="text-white/60">{k}</span></span>))}
            </div>
            <div className="scroll-x mt-3">
              <button onClick={() => setClub('all')} className={cx('shrink-0 rounded-full px-3 py-1 text-xs font-semibold', club === 'all' ? 'bg-white text-ink-950' : 'bg-white/10 text-white/60')}>All clubs</button>
              {db.clubs.map((c) => (
                <button key={c.id} onClick={() => setClub(c.id)} className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold" style={{ background: club === c.id ? c.color : `${c.color}22`, color: club === c.id ? '#000000' : c.color }}>{c.name}</button>
              ))}
            </div>
          </Card>

          {/* meeting points */}
          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/45"><Flag size={13} /> Common points</div>
            {db.meeting_points.length === 0 && <p className="text-sm text-white/40">No common points yet.</p>}
            <div className="space-y-2.5">
              {[...db.meeting_points].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((m) => {
                const d = myLoc ? haversine([myLoc.lat, myLoc.lng], [m.lat, m.lng]) : null;
                return (
                  <div key={m.id} className="rounded-2xl bg-white/[.06] p-3">
                    <button onClick={() => setFly({ lat: m.lat, lng: m.lng, zoom: 16, key: Date.now() })} className="w-full text-left">
                      <div className="font-semibold">{m.name}</div>
                      {m.deadline && <div className="text-xs text-neon-lime">By {fmtTime(m.deadline)} · {relTime(m.deadline)}</div>}
                      <div className="mt-0.5 text-xs text-white/50">{m.description}{d !== null && ` · ${fmtDist(d)} away`}</div>
                    </button>
                    <div className="mt-2 flex gap-2">
                      <a href={mapsDir(m.lat, m.lng)} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-xs font-bold uppercase text-black"><Navigation size={13} />Navigate</a>
                      {canMeet && <Btn size="sm" variant="ghost" onClick={() => { remove('meeting_points', m.id); log('meeting_point.delete', m.name); }} icon={<Trash2 size={13} />} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {nearby.length > 0 && (
            <Card className="p-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">Nearest to you</div>
              {nearby.map(({ l, km }) => { const p = db.profiles.find((x) => x.id === l.id); return p ? (
                <div key={l.id} className="flex items-center gap-3 py-1.5"><Avatar name={p.name} hue={p.avatar_hue} size={30} /><span className="flex-1 truncate text-sm">{p.name}</span><span className="text-xs text-white/50">{fmtDist(km)}</span></div>) : null; })}
            </Card>
          )}

          {isStaff && activeSos.length > 0 && (
            <Card className="border-neon-red/50 p-4">
              <div className="mb-2 flex items-center gap-2 font-semibold text-neon-red"><AlertTriangle size={16} /> Active SOS</div>
              {activeSos.map((s) => { const p = db.profiles.find((x) => x.id === s.user_id); return (
                <div key={s.id} className="flex items-center gap-2 py-1.5 text-sm">
                  <span className="flex-1">{p?.name} · {relTime(s.created_at)}{p?.phone ? <span className="block text-xs text-white/50">{p.phone}</span> : null}</span>
                  {s.lat !== null && <Btn size="sm" variant="soft" onClick={() => setFly({ lat: s.lat!, lng: s.lng!, zoom: 16, key: Date.now() })}>Locate</Btn>}
                  <Btn size="sm" variant="lime" onClick={() => { upsert('sos_alerts', { ...s, resolved: true }); log('sos.resolve', p?.name ?? ''); }}>Resolve</Btn>
                </div>); })}
            </Card>
          )}
        </div>
      </div>

      {/* publish point */}
      <Modal open={!!picked} onClose={() => setPicked(null)} title="New common meeting point">
        <div className="space-y-3">
          <Field label="Quick-fill from landmark">
            <Select value={form.landmark} onChange={(e) => {
              const lm = cityObj.landmarks.find((x) => x.name === e.target.value);
              setForm((f) => ({ ...f, landmark: e.target.value, name: lm ? lm.name : f.name })); if (lm) setPicked({ lat: lm.lat, lng: lm.lng });
            }}>
              <option value="">— drop pin location —</option>
              {cityObj.landmarks.map((l) => <option key={l.name}>{l.name}</option>)}
            </Select>
          </Field>
          <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Mandi Bus Drop-off" /></Field>
          <Field label="Description"><Textarea value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Landmark, who to look for…" /></Field>
          <Field label="Everyone must reach by"><Input type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></Field>
          <div className="rounded-2xl bg-white/[.06] p-3 text-xs text-white/50">{picked?.lat.toFixed(5)}, {picked?.lng.toFixed(5)} · publishing sends an urgent announcement to the whole contingent.</div>
          <Btn variant="lime" className="w-full" size="lg" disabled={!form.name.trim()} onClick={saveMeet} icon={<Plus size={18} />}>Publish to contingent</Btn>
        </div>
      </Modal>

      <Modal open={sosOpen} onClose={() => setSosOpen(false)} title="Send emergency SOS?">
        <p className="mb-4 text-sm text-white/60">This alerts the host and emergency POCs immediately{myLoc ? ' with your live location' : ' (turn on location sharing so they can find you)'}. Use only for real emergencies.</p>
        <div className="flex gap-2"><Btn variant="ghost" className="flex-1" onClick={() => setSosOpen(false)}>Cancel</Btn><Btn variant="danger" className="flex-1" onClick={sendSOS} icon={<ShieldAlert size={16} />}>Send SOS</Btn></div>
      </Modal>
    </div>
  );
}
