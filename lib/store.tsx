'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AttStatus, DB, emptyDB, Perm, Profile, StoredFile, TableName, TABLES } from './types';
import { supabase, isCloud } from './supabase';
import { buildSeed } from './seed';
import { uid } from './utils';

export const LS_DB = 'contingentos.demo.db.v28';
export const LS_ME = 'contingentos.demo.me.v28';
const LS_CLOUD = 'contingentos.cloud.cache.v1'; // last data seen, for opening the app offline
const LS_SHARE = 'contingentos.share.v1'; // set while THIS device is sharing its location

export type ToastKind = 'ok' | 'err' | 'info';
export interface ToastItem { id: number; msg: string; kind: ToastKind }
export type Stage = 'loading' | 'signed_out' | 'need_invite' | 'in' | 'unreachable';
type Share = { uid: string; until: number };

/** Tables whose writers may insert and update alike, so one upsert on the natural key is safe. */
const UPSERT: Partial<Record<TableName, { onConflict: string; ignoreDuplicates?: boolean }>> = {
  locations: { onConflict: 'id' },
  attendance: { onConflict: 'session_id,user_id' },
  event_participants: { onConflict: 'event_id,user_id', ignoreDuplicates: true },
};
/** Mirrors the "on delete cascade" foreign keys, so the screen and demo mode match the database. */
const CASCADE: Partial<Record<TableName, [TableName, string][]>> = {
  events: [['event_participants', 'event_id']],
  travel_legs: [['tickets', 'leg_id']],
};

const readJson = <T,>(key: string): T | null => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') as T; } catch { return null; }
};
type Row<K extends TableName> = DB[K][number];

interface Ctx {
  db: DB;
  me: Profile | null;
  stage: Stage;
  cloud: boolean;
  isHost: boolean;
  isStaff: boolean;
  can: (p: Perm) => boolean;
  upsert: <K extends TableName>(t: K, row: Row<K>) => void;
  upsertMany: <K extends TableName>(t: K, rows: Row<K>[]) => void;
  remove: (t: TableName, id: string) => void;
  log: (action: string, detail?: string) => void;
  toasts: ToastItem[];
  toast: (msg: string, kind?: ToastKind) => void;
  markAttendance: (sessionId: string, userId: string, status: AttStatus, method?: 'manual' | 'qr') => void;
  checkIn: (code: string) => Promise<string | null>;
  demoLogin: (profileId: string) => void;
  loginWithInvite: (code: string) => Promise<string | null>;
  sendMagicLink: (email: string) => Promise<string | null>;
  claimInvite: (code: string) => Promise<string | null>;
  signOut: () => void;
  resetDemo: () => void;
  uploadFile: (bucket: 'tickets' | 'evidence' | 'lostfound', ownerId: string, file: File) => Promise<StoredFile>;
  fileUrl: (bucket: 'tickets' | 'evidence' | 'lostfound', path: string) => Promise<string>;
  importRoster: (rows: { name: string; email: string; phone: string; club: string; bus: string }[]) => Promise<{ name: string; code: string }[]>;
  /** true while this device is sharing its location */
  sharingHere: boolean;
  gpsAccuracy: number | null;
  startSharing: (hours: number) => void;
  stopSharing: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);
export const useStore = () => {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
};

const upsertList = <T extends { id: string }>(list: T[], row: T): T[] => {
  const i = list.findIndex((r) => r.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice(); next[i] = row; return next;
};

async function fetchAll(table: string) {
  if (!supabase) return [];
  const out: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    // a stable order, or rows can be skipped or repeated between pages
    const { data, error } = await supabase.from(table).select('*').order('id').range(from, from + 999);
    if (error) { if (table === 'invites' || table === 'audit_logs') return []; throw error; }
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(emptyDB());
  const [stage, setStage] = useState<Stage>('loading');
  const [meId, setMeId] = useState<string | null>(null); // demo
  const [authUid, setAuthUid] = useState<string | null>(null); // cloud
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dbRef = useRef(db);
  dbRef.current = db;
  const hydrated = useRef(false);
  const [share, setShare] = useState<Share | null>(null);
  const [gpsAccuracy, setAccuracy] = useState<number | null>(null);
  const loadedUid = useRef<string | null>(null);
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);

  const me = useMemo(
    () => (isCloud ? db.profiles.find((p) => p.auth_id === authUid) : db.profiles.find((p) => p.id === meId)) || null,
    [db.profiles, meId, authUid]
  );
  const meRef = useRef(me);
  meRef.current = me;

  const toast = useCallback((msg: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  // ---------- boot ----------
  const loadAll = useCallback(async () => {
    if (!supabase) return;
    const next = emptyDB();
    await Promise.all(TABLES.map(async (t) => { (next as unknown as Record<string, unknown[]>)[t] = await fetchAll(t); }));
    setDb(next);
    hydrated.current = true;
  }, []);

  const unsubscribe = useCallback(() => {
    if (channelRef.current) supabase?.removeChannel(channelRef.current);
    channelRef.current = null;
  }, []);

  const subscribe = useCallback(() => {
    if (!supabase || channelRef.current) return;
    const ch = supabase
      .channel('contingentos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
        const t = payload.table as TableName;
        if (!TABLES.includes(t)) return;
        if (t === 'locations') return; // locations are polled, not pushed: 165 phones x 165 listeners would flood realtime
        setDb((prev) => {
          const list = prev[t] as { id: string }[];
          if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string }).id;
            return { ...prev, [t]: list.filter((r) => r.id !== oldId) };
          }
          return { ...prev, [t]: upsertList(list, payload.new as { id: string }) };
        });
      })
      .subscribe();
    channelRef.current = ch;
  }, []);

  // Live locations: poll every 15s while the app is visible (one cheap read per phone) instead of realtime fan-out.
  useEffect(() => {
    if (!supabase || stage !== 'in') return;
    let stop = false;
    const pull = async () => {
      // only while the map is open: keeps free-tier egress tiny
      const role = meRef.current?.role;
      if (role !== 'host' && role !== 'poc') return; // members only upload their own position; staff read everyone
      if (document.visibilityState !== 'visible' || !window.location.hash.startsWith('#map')) return;
      try {
        const { data, error } = await supabase!.from('locations').select('id,lat,lng,updated_at,expires_at').gt('expires_at', new Date().toISOString()).limit(1000);
        if (error) throw error;
        if (!stop) setDb((prev) => ({ ...prev, locations: data as DB['locations'] }));
      } catch { /* offline: keep the last known positions */ }
    };
    const iv = setInterval(pull, 20000);
    window.addEventListener('hashchange', pull);
    pull();
    const vis = () => { if (document.visibilityState === 'visible') pull(); };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; clearInterval(iv); document.removeEventListener('visibilitychange', vis); window.removeEventListener('hashchange', pull); };
  }, [stage]);

  const handleSession = useCallback(async (uidStr: string | null) => {
    if (!supabase) return;
    loadedUid.current = uidStr;
    if (!uidStr) {
      hydrated.current = false;
      unsubscribe();
      localStorage.removeItem(LS_CLOUD);
      setDb(emptyDB()); setAuthUid(null); setStage('signed_out');
      return;
    }
    setAuthUid(uidStr);
    try {
      const { data, error } = await supabase.from('profiles').select('id').eq('auth_id', uidStr).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) { setStage('need_invite'); return; }
      await loadAll();
    } catch {
      // no network (or server trouble) is not the same as "not registered"
      const cached = readJson<{ uid: string; db: DB }>(LS_CLOUD);
      if (cached?.uid !== uidStr) { setStage('unreachable'); return; }
      setDb({ ...emptyDB(), ...cached.db });
      hydrated.current = true;
      toast('Offline — showing your last saved data', 'info');
    }
    subscribe();
    setStage('in');
  }, [loadAll, subscribe, unsubscribe, toast]);

  useEffect(() => {
    setShare(readJson<Share>(LS_SHARE));
    if (!supabase) {
      // DEMO MODE
      let loaded: DB | null = null;
      try { const raw = localStorage.getItem(LS_DB); if (raw) loaded = JSON.parse(raw); } catch { /* ignore */ }
      if (!loaded || !loaded.profiles?.length) loaded = buildSeed().db;
      setDb({ ...emptyDB(), ...loaded });
      hydrated.current = true;
      const m = localStorage.getItem(LS_ME);
      if (m) setMeId(m);
      setStage(m ? 'in' : 'signed_out');
      return;
    }
    supabase.auth.getSession().then(({ data, error }) => {
      // an expired token cannot be refreshed offline; fall back to whoever was last signed in here
      const offlineUid = error ? readJson<{ uid: string }>(LS_CLOUD)?.uid : undefined;
      handleSession(data.session?.user.id ?? offlineUid ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'SIGNED_OUT') handleSession(null);
      else if (e !== 'INITIAL_SESSION' && s && s.user.id !== loadedUid.current) handleSession(s.user.id);
    });
    const online = () => { if (hydrated.current) loadAll().catch(() => {}); };
    window.addEventListener('online', online);
    return () => { sub.subscription.unsubscribe(); window.removeEventListener('online', online); };
  }, [handleSession, loadAll]);

  // persist: the whole demo db, or an offline copy of the cloud data
  useEffect(() => {
    if (!hydrated.current || (isCloud && !authUid)) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(isCloud ? LS_CLOUD : LS_DB, JSON.stringify(isCloud ? { uid: authUid, db } : db)); }
      catch { toast('Browser storage is full — recent changes may be lost on reload', 'err'); }
    }, 300);
    return () => clearTimeout(t);
  }, [db, authUid, toast]);

  // ---------- mutations ----------
  const reload = useCallback(async (t: TableName) => {
    const rows = await fetchAll(t) as { id: string }[];
    setDb((prev) => ({ ...prev, [t]: rows }));
    return rows;
  }, []);

  /**
   * Writes go out one at a time, in the order they were made: a child row must not overtake its
   * parent, and two quick taps on one row must land in order. A refused write is rolled back.
   */
  const enqueue = useCallback((t: TableName, job: () => Promise<string | null>) => {
    writes.current = writes.current.then(async () => {
      let problem: string | null;
      try { problem = await job(); } catch (e) { problem = (e as Error).message; }
      if (!problem) return;
      toast(problem, 'err');
      try { await reload(t); } catch { /* offline: keep what is on screen */ }
    });
  }, [reload, toast]);

  const persist = useCallback((t: TableName, rows: { id: string }[], existed: Set<string>) => {
    const sb = supabase;
    if (!sb) return;
    const inChunks = (list: unknown[], send: (chunk: never[]) => PromiseLike<{ error: { message: string } | null }>) => {
      for (let i = 0; i < list.length; i += 500) {
        const chunk = list.slice(i, i + 500) as never[];
        enqueue(t, async () => (await send(chunk)).error?.message ?? null);
      }
    };
    const conflict = UPSERT[t];
    if (conflict) { inChunks(rows, (c) => sb.from(t).upsert(c, conflict)); return; }
    // upsert would also have to pass the INSERT policy, which blocks e.g. reviewers editing others' rows
    inChunks(rows.filter((r) => !existed.has(r.id)), (c) => sb.from(t).insert(c));
    rows.filter((r) => existed.has(r.id)).forEach((row) => enqueue(t, async () => {
      const { data, error } = await sb.from(t).update(row as never).eq('id', row.id).select('id');
      return error?.message ?? (data?.length ? null : 'You do not have permission to change that.');
    }));
  }, [enqueue]);

  const upsertMany = useCallback(<K extends TableName>(t: K, rows: Row<K>[]) => {
    if (!rows.length) return;
    const incoming = rows as { id: string }[];
    const merge = (list: { id: string }[]) => incoming.reduce((acc, r) => upsertList(acc, r), list);
    const current = dbRef.current[t] as { id: string }[];
    const existed = new Set(current.map((r) => r.id));
    dbRef.current = { ...dbRef.current, [t]: merge(current) };
    setDb((prev) => ({ ...prev, [t]: merge(prev[t] as { id: string }[]) }));
    persist(t, incoming, existed);
  }, [persist]);

  const upsert = useCallback(<K extends TableName>(t: K, row: Row<K>) => upsertMany(t, [row]), [upsertMany]);

  const remove = useCallback((t: TableName, id: string) => {
    const drop = (prev: DB): DB => {
      const next = { ...prev, [t]: (prev[t] as { id: string }[]).filter((r) => r.id !== id) } as DB;
      (CASCADE[t] ?? []).forEach(([child, key]) => {
        (next as unknown as Record<string, unknown[]>)[child] = (next[child] as unknown as Record<string, unknown>[]).filter((r) => r[key] !== id);
      });
      return next;
    };
    dbRef.current = drop(dbRef.current);
    setDb(drop);
    const sb = supabase;
    if (!sb) return;
    enqueue(t, async () => {
      const { data, error } = await sb.from(t).delete().eq('id', id).select('id');
      if (error) return error.message;
      if (data?.length) return null;
      // nothing deleted: either already gone, or row level security refused
      return (await reload(t)).some((r) => r.id === id) ? 'You do not have permission to delete that.' : null;
    });
  }, [enqueue, reload]);

  const log = useCallback((action: string, detail = '') => {
    const m = meRef.current; if (!m) return;
    upsert('audit_logs', { id: uid(), actor_id: m.id, action, detail, created_at: new Date().toISOString() });
  }, [upsert]);

  const markAttendance = useCallback((sessionId: string, userId: string, status: AttStatus, method: 'manual' | 'qr' = 'manual') => {
    const existing = dbRef.current.attendance.find((a) => a.session_id === sessionId && a.user_id === userId);
    upsert('attendance', {
      id: existing?.id ?? uid(), session_id: sessionId, user_id: userId, status, method,
      marked_by: meRef.current?.id ?? null, marked_at: new Date().toISOString(),
    });
  }, [upsert]);

  const checkIn = useCallback(async (raw: string): Promise<string | null> => {
    const code = raw.trim().toUpperCase();
    if (!code) return 'Enter the code shown by your POC.';
    if (supabase) {
      const { error } = await supabase.rpc('check_in', { p_code: code });
      if (error) return error.message;
      const rows = await fetchAll('attendance');
      setDb((p) => ({ ...p, attendance: rows as DB['attendance'] }));
      return null;
    }
    const s = dbRef.current.att_sessions.find((x) => x.code === code);
    const m = meRef.current;
    if (!s || !m) return 'Invalid code.';
    if (!s.open) return 'This attendance session is closed.';
    if (s.expires_at && new Date(s.expires_at).getTime() < Date.now()) return 'Code expired — ask your POC for a fresh QR.';
    if (s.scope === 'club' && s.club_id !== m.club_id) return 'This session is for another club.';
    markAttendance(s.id, m.id, 'present', 'qr');
    return null;
  }, [markAttendance]);

  // ---------- auth ----------
  const demoLogin = useCallback((profileId: string) => {
    localStorage.setItem(LS_ME, profileId);
    setMeId(profileId);
    setStage('in');
  }, []);

  const loginWithInvite = useCallback(async (codeRaw: string) => {
    const code = codeRaw.trim().toUpperCase();
    const inv = dbRef.current.invites.find((i) => i.code === code);
    if (!inv) return 'Invalid invite code. Check with your host.';
    const p = dbRef.current.profiles.find((x) => x.id === inv.profile_id);
    if (p && !p.claimed) upsert('profiles', { ...p, claimed: true });
    demoLogin(inv.profile_id);
    return null;
  }, [demoLogin, upsert]);

  const sendMagicLink = useCallback(async (email: string) => {
    if (!supabase) return 'Cloud not configured.';
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    return error ? error.message : null;
  }, []);

  const claimInvite = useCallback(async (code: string) => {
    if (!supabase) return 'Cloud not configured.';
    // Code-only login: reuse the session, or create an anonymous one, then claim the invite.
    let { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      const { data, error: e1 } = await supabase.auth.signInAnonymously();
      if (e1) return e1.message;
      session = data.session;
    }
    const { error } = await supabase.rpc('claim_invite', { p_code: code.trim().toUpperCase() });
    if (error) return error.message;
    await handleSession(session!.user.id);
    return null;
  }, [handleSession]);

  // ---------- location sharing ----------
  // Lives here rather than on the map screen, so it keeps running while the member uses the rest of the app.
  const endShare = useCallback(() => {
    localStorage.removeItem(LS_SHARE);
    setShare(null);
    setAccuracy(null);
    const m = meRef.current;
    if (m && dbRef.current.locations.some((l) => l.id === m.id)) remove('locations', m.id);
  }, [remove]);

  const startSharing = useCallback((hours: number) => {
    const m = meRef.current;
    if (!m) return;
    if (!('geolocation' in navigator)) { toast('GPS unavailable on this device/browser', 'err'); return; }
    const next = { uid: m.id, until: Date.now() + hours * 36e5 };
    localStorage.setItem(LS_SHARE, JSON.stringify(next));
    setShare(next);
    toast(`Sharing live GPS for ${hours}h — only the contingent can see you`);
  }, [toast]);

  const myId = me?.id;
  const sharingHere = !!share && share.uid === myId;
  useEffect(() => {
    if (stage !== 'in' || !myId || !share || share.uid !== myId) return;
    if (share.until <= Date.now()) { endShare(); return; }
    if (!('geolocation' in navigator)) return;
    let lastSent = 0, warned = false;
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        if (Date.now() >= share.until) { endShare(); return; }
        setAccuracy(Math.round(pos.coords.accuracy));
        if (Date.now() - lastSent < 15000) return;
        lastSent = Date.now();
        // the expiry is fixed when sharing starts; later fixes must not push it back
        upsert('locations', { id: myId, lat: pos.coords.latitude, lng: pos.coords.longitude, updated_at: new Date().toISOString(), expires_at: new Date(share.until).toISOString() });
      },
      (err) => {
        if (err.code === 1) { endShare(); toast('Location permission denied — enable GPS to share', 'err'); }
        else if (!warned && !lastSent) { warned = true; toast('Waiting for a GPS signal — try moving to an open area', 'info'); }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
    const stopAt = setTimeout(endShare, share.until - Date.now());
    return () => { navigator.geolocation.clearWatch(watch); clearTimeout(stopAt); };
  }, [stage, myId, share, upsert, endShare, toast]);

  // keep the screen awake while sharing — web apps can't track location once the screen locks or the app is closed
  useEffect(() => {
    if (!sharingHere || !('wakeLock' in navigator)) return;
    type Lock = { release: () => Promise<void> };
    let lock: Lock | null = null;
    const wl = (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<Lock> } }).wakeLock;
    const get = async () => { try { lock = await wl.request('screen'); } catch { /* denied or unsupported */ } };
    get();
    const vis = () => { if (document.visibilityState === 'visible') get(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); };
  }, [sharingHere]);

  const signOut = useCallback(() => {
    endShare(); // a signed-out member must not stay on the map
    const sb = supabase;
    if (sb) { writes.current.then(() => sb.auth.signOut()).then(() => handleSession(null)); return; }
    localStorage.removeItem(LS_ME); setMeId(null); setStage('signed_out');
  }, [endShare, handleSession]);

  const resetDemo = useCallback(() => {
    if (isCloud) return;
    localStorage.removeItem(LS_SHARE);
    setShare(null);
    const s = buildSeed();
    setDb(s.db);
    toast('Demo data reset', 'info');
  }, [toast]);

  // ---------- storage ----------
  const uploadFile = useCallback(async (bucket: 'tickets' | 'evidence' | 'lostfound', ownerId: string, file: File): Promise<StoredFile> => {
    if (supabase) {
      const path = `${ownerId}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, '_')}`;
      const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
      if (error) throw new Error(error.message);
      return { name: file.name, path, type: file.type };
    }
    if (file.size > 2.5 * 1024 * 1024) throw new Error('Demo mode stores files in the browser — keep files under 2.5 MB.');
    const dataUrl: string = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(file); });
    return { name: file.name, path: dataUrl, type: file.type };
  }, []);

  const fileUrl = useCallback(async (bucket: 'tickets' | 'evidence' | 'lostfound', path: string) => {
    if (!supabase || path.startsWith('data:')) return path;
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 10);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }, []);

  const importRoster = useCallback(async (rows: { name: string; email: string; phone: string; club: string; bus: string }[]) => {
    if (supabase) {
      const { data, error } = await supabase.rpc('import_roster', { rows });
      if (error) throw new Error(error.message);
      await loadAll();
      return (data || []) as { name: string; code: string }[];
    }
    const out: { name: string; code: string }[] = [];
    const profiles: Profile[] = []; const invites: DB['invites'] = [];
    let seq = dbRef.current.invites.length + 1;
    rows.forEach((r) => {
      const club = dbRef.current.clubs.find((c) => c.name.toLowerCase() === r.club.toLowerCase());
      const p: Profile = { id: uid(), auth_id: null, name: r.name, email: r.email || null, phone: r.phone || null, role: 'participant', club_id: club?.id ?? null, perms: [], bus: r.bus || null, claimed: false, avatar_hue: Math.floor(Math.random() * 360) };
      const code = `ITD-${String(seq++).padStart(4, '0')}`;
      profiles.push(p); invites.push({ id: uid(), profile_id: p.id, code });
      out.push({ name: p.name, code });
    });
    upsertMany('profiles', profiles); upsertMany('invites', invites);
    log('roster.import', `${rows.length} members`); // in cloud mode the RPC records this itself
    return out;
  }, [loadAll, upsertMany, log]);

  const isHost = me?.role === 'host';
  const isStaff = !!me && me.role !== 'participant';
  const can = useCallback((p: Perm) => !!me && (me.role === 'host' || me.perms.includes(p)), [me]);

  const value: Ctx = {
    db, me, stage, cloud: isCloud, isHost, isStaff, can, upsert, upsertMany, remove, log, toasts, toast,
    markAttendance, checkIn, demoLogin, loginWithInvite, sendMagicLink, claimInvite, signOut, resetDemo,
    uploadFile, fileUrl, importRoster, sharingHere, gpsAccuracy, startSharing, stopSharing: endShare,
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
