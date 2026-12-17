'use client';
import dynamic from 'next/dynamic';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Crosshair, Flag, Navigation, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, fmtDT, mapsDir, relTime, toLocalInput, uid } from '@/lib/utils';
import { CITIES, cityOf } from '@/lib/geo';
import type { Profile } from '@/lib/types';
import { Btn, Card, Field, Header, Input, Modal, Select, Textarea } from './ui';
import type { Fly, Pin } from './MapCanvas';

const MapCanvas = dynamic(() => import('./MapCanvas'), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-white/40">Loading map…</div> });

export default function MapScreen() {
  const { me: meMaybe, db, can, isHost, upsert, remove, log, toast } = useStore();
  const me = meMaybe as Profile;
  const [fly, setFly] = useState<Fly | null>(null);
  const [city, setCity] = useState('mandi');
  const [pick, setPick] = useState(false);
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [form, setForm] = useState({ name: '', desc: '', deadline: toLocalInput(new Date(Date.now() + 36e5 * 3).toISOString()), landmark: '' });
  const [targetAll, setTargetAll] = useState(true);
  const [targetClubs, setTargetClubs] = useState<string[]>([]);
  const canSos = isHost || can('contentions');
  const canMeet = can('meeting_points');

  const flyTo = (id: string) => { const c = CITIES.find((x) => x.id === id)!; setCity(id); setFly({ lat: c.center[0], lng: c.center[1], zoom: c.zoom, key: Date.now() }); };
  useEffect(() => { flyTo('mandi'); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  // ---- pins ----
  const pins: Pin[] = useMemo(() => {
    const out: Pin[] = [];
    db.sos_alerts.filter((s) => !s.resolved && s.lat !== null && s.lng !== null && (canSos || s.user_id === me.id)).forEach((s) => {
      const p = db.profiles.find((x) => x.id === s.user_id);
      out.push({ id: `sos-${s.id}`, lat: s.lat!, lng: s.lng!, label: `SOS · ${p?.name ?? ''}`, sub: relTime(s.created_at), color: '#ff3b00', kind: 'sos' });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.profiles, db.sos_alerts, me.id, canSos]);

  const points = db.meeting_points.map((m) => ({ id: m.id, lat: m.lat, lng: m.lng, name: m.name, desc: m.description, when: m.deadline ? `Be there by ${fmtDT(m.deadline)}` : undefined }));

  // ---- meeting point creation ----
  const cityObj = CITIES.find((c) => c.id === city)!;
  const onPick = (lat: number, lng: number) => { setPicked({ lat, lng }); setPick(false); };
  const saveMeet = () => {
    if (!picked || !form.name.trim()) return;
    const deadline = form.deadline ? new Date(form.deadline).toISOString() : null;
    upsert('meeting_points', { id: uid(), name: form.name.trim(), description: form.desc, lat: picked.lat, lng: picked.lng, city: cityOf(picked.lat, picked.lng).id, deadline, created_by: me.id, created_at: new Date().toISOString() });
    const targets = targetAll ? [null] : targetClubs;
    targets.forEach((cid) => {
      upsert('announcements', { id: uid(), title: `Common point: ${form.name.trim()}`, body: `Gather at ${form.name.trim()}${deadline ? ` by ${fmtDT(deadline)}` : ''}. ${form.desc} Open Live Map → Navigate.`, priority: 'urgent', club_id: cid, created_by: me.id, created_at: new Date().toISOString() });
    });
    log('meeting_point.create', form.name);
    toast('Common point published — contingent notified');
    setPicked(null); setTargetAll(true); setTargetClubs([]); setForm({ name: '', desc: '', deadline: toLocalInput(new Date(Date.now() + 36e5 * 3).toISOString()), landmark: '' });
  };

  const sendSOS = () => {
    upsert('sos_alerts', { id: uid(), user_id: me.id, lat: null, lng: null, created_at: new Date().toISOString(), resolved: false });
    log('sos.raise', me.name);
    setSosOpen(false);
    toast('SOS sent to host & emergency POCs', 'err');
  };
  const activeSos = db.sos_alerts.filter((s) => !s.resolved);

  return (
    <div>
      <Header title="Live Map" sub={`${db.meeting_points.length} common point${db.meeting_points.length === 1 ? '' : 's'}`}
        right={<Btn variant="danger" size="sm" icon={<ShieldAlert size={15} />} onClick={() => setSosOpen(true)}>SOS</Btn>} />

      {isHost && (
        <div className="scroll-x mb-3 -mx-4 px-4 lg:mx-0 lg:px-0">
          {CITIES.map((c) => (
            <button key={c.id} onClick={() => flyTo(c.id)} className={cx('tap shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition', city === c.id ? 'text-ink-950' : 'glass text-white/70')}
              style={city === c.id ? { background: c.color } : undefined}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative h-[52dvh] min-h-[360px] overflow-hidden rounded-3xl border border-white/10 lg:h-[640px]">
          <MapCanvas pins={pins} points={points} fly={fly} pickMode={pick} picked={picked} onPick={onPick} />
          {pick && (
            <div className="absolute inset-x-3 top-3 z-[500] flex items-center justify-between gap-2 rounded-2xl bg-neon-lime px-4 py-2.5 font-semibold text-ink-950 animate-slideUp">
              <span className="flex items-center gap-2 text-sm"><Crosshair size={16} /> Tap the map to drop the common point</span>
              <button onClick={() => setPick(false)}><X size={18} /></button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {/* host: add common point */}
          {canMeet && (
            <Btn variant="lime" className="w-full" size="lg" icon={<Flag size={18} />} onClick={() => { setPick(true); }}>Add common point</Btn>
          )}

          {/* meeting points */}
          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/45"><Flag size={13} /> Common points</div>
            {db.meeting_points.length === 0 && <p className="text-sm text-white/40">No common points yet.</p>}
            <div className="space-y-2.5">
              {[...db.meeting_points].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((m) => (
                  <div key={m.id} className="rounded-2xl bg-white/[.06] p-3">
                    <button onClick={() => setFly({ lat: m.lat, lng: m.lng, zoom: 16, key: Date.now() })} className="w-full text-left">
                      <div className="font-semibold">{m.name}</div>
                      {m.deadline && <div className="text-xs text-neon-lime">By {fmtDT(m.deadline)} · {relTime(m.deadline)}</div>}
                      <div className="mt-0.5 text-xs text-white/50">{m.description}</div>
                    </button>
                    <div className="mt-2 flex gap-2">
                      <a href={mapsDir(m.lat, m.lng)} target="_blank" rel="noreferrer" className="tap inline-flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-xs font-bold uppercase text-black"><Navigation size={13} />Navigate</a>
                      {canMeet && <Btn size="sm" variant="ghost" onClick={() => { remove('meeting_points', m.id); log('meeting_point.delete', m.name); }} icon={<Trash2 size={13} />} />}
                    </div>
                  </div>
              ))}
            </div>
          </Card>

          {canSos && activeSos.length > 0 && (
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
          <Field label="Notify">
            <div className="flex flex-wrap gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/[.07] px-3 py-1.5 text-xs font-semibold">
                <input type="checkbox" checked={targetAll} onChange={(e) => { setTargetAll(e.target.checked); if (e.target.checked) setTargetClubs([]); }} />
                Everyone
              </label>
              {db.clubs.map((c) => {
                const on = targetAll || targetClubs.includes(c.id);
                return (
                  <label key={c.id} className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/[.07] px-3 py-1.5 text-xs font-semibold">
                    <input type="checkbox" checked={on} onChange={(e) => {
                      if (targetAll) { setTargetAll(false); setTargetClubs(db.clubs.filter((x) => x.id !== c.id).map((x) => x.id)); }
                      else if (e.target.checked) setTargetClubs((s) => [...s, c.id]);
                      else setTargetClubs((s) => s.filter((x) => x !== c.id));
                    }} />
                    {c.name}
                  </label>
                );
              })}
            </div>
          </Field>
          <Field label="Description"><Textarea value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Landmark, who to look for…" /></Field>
          <Field label="Everyone must reach by"><Input type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></Field>
          <div className="rounded-2xl bg-white/[.06] p-3 text-xs text-white/50">{picked?.lat.toFixed(5)}, {picked?.lng.toFixed(5)} · publishing sends an urgent announcement to the whole contingent.</div>
          <Btn variant="lime" className="w-full" size="lg" disabled={!form.name.trim()} onClick={saveMeet} icon={<Plus size={18} />}>Publish to contingent</Btn>
        </div>
      </Modal>

      <Modal open={sosOpen} onClose={() => setSosOpen(false)} title="Send emergency SOS?">
        <p className="mb-4 text-sm text-white/60">This alerts the host and emergency POCs immediately. Use only for real emergencies.</p>
        <div className="flex gap-2"><Btn variant="ghost" className="flex-1" onClick={() => setSosOpen(false)}>Cancel</Btn><Btn variant="danger" className="flex-1" onClick={sendSOS} icon={<ShieldAlert size={16} />}>Send SOS</Btn></div>
      </Modal>
    </div>
  );
}
