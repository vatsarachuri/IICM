'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AttStatus, DB, emptyDB, Perm, Profile, StoredFile, TableName, TABLES } from './types';
import { supabase, isCloud } from './supabase';
import { buildSeed } from './seed';
import { uid } from './utils';

const LS_DB = 'contingentos.demo.db.v21';
const LS_ME = 'contingentos.demo.me.v21';

export type ToastKind = 'ok' | 'err' | 'info';
export interface ToastItem { id: number; msg: string; kind: ToastKind }
export type Stage = 'loading' | 'signed_out' | 'need_invite' | 'in';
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
    const { data, error } = await supabase.from(table).select('*').range(from, from + 999);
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

  const subscribe = useCallback(() => {
    if (!supabase || channelRef.current) return;
    const ch = supabase
      .channel('contingentos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
        const t = payload.table as TableName;
        if (!TABLES.includes(t)) return;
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

  const handleSession = useCallback(async (uidStr: string | null) => {
    if (!supabase) return;
    if (!uidStr) { setAuthUid(null); setStage('signed_out'); return; }
    setAuthUid(uidStr);
    const { data } = await supabase.from('profiles').select('id').eq('auth_id', uidStr).maybeSingle();
    if (!data) { setStage('need_invite'); return; }
    await loadAll();
    subscribe();
    setStage('in');
  }, [loadAll, subscribe]);

  useEffect(() => {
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
    supabase.auth.getSession().then(({ data }) => handleSession(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { handleSession(s?.user.id ?? null); });
    return () => { sub.subscription.unsubscribe(); };
  }, [handleSession]);

  // persist demo db
  useEffect(() => {
    if (isCloud || !hydrated.current) return;
    const t = setTimeout(() => { try { localStorage.setItem(LS_DB, JSON.stringify(db)); } catch { /* quota */ } }, 300);
    return () => clearTimeout(t);
  }, [db]);

  // ---------- mutations ----------
  const persist = useCallback((t: TableName, rows: unknown[]) => {
    if (!supabase) return;
    supabase.from(t).upsert(rows as never[]).then(({ error }) => { if (error) toast(error.message, 'err'); });
  }, [toast]);

  const upsert = useCallback(<K extends TableName>(t: K, row: Row<K>) => {
    setDb((prev) => ({ ...prev, [t]: upsertList(prev[t] as { id: string }[], row as { id: string }) }));
    persist(t, [row]);
  }, [persist]);

  const upsertMany = useCallback(<K extends TableName>(t: K, rows: Row<K>[]) => {
    setDb((prev) => {
      let list = prev[t] as { id: string }[];
      rows.forEach((r) => { list = upsertList(list, r as { id: string }); });
      return { ...prev, [t]: list };
    });
    for (let i = 0; i < rows.length; i += 500) persist(t, rows.slice(i, i + 500));
  }, [persist]);

  const remove = useCallback((t: TableName, id: string) => {
    setDb((prev) => ({ ...prev, [t]: (prev[t] as { id: string }[]).filter((r) => r.id !== id) }));
    if (supabase) supabase.from(t).delete().eq('id', id).then(({ error }) => { if (error) toast(error.message, 'err'); });
  }, [toast]);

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
    demoLogin(inv.profile_id);
    return null;
  }, [demoLogin]);

  const sendMagicLink = useCallback(async (email: string) => {
    if (!supabase) return 'Cloud not configured.';
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    return error ? error.message : null;
  }, []);

  const claimInvite = useCallback(async (code: string) => {
    if (!supabase) return 'Cloud not configured.';
    const { error } = await supabase.rpc('claim_invite', { p_code: code.trim().toUpperCase() });
    if (error) return error.message;
    await handleSession(authUid);
    return null;
  }, [authUid, handleSession]);

  const signOut = useCallback(() => {
    if (supabase) { supabase.auth.signOut(); channelRef.current?.unsubscribe(); channelRef.current = null; setDb(emptyDB()); return; }
    localStorage.removeItem(LS_ME); setMeId(null); setStage('signed_out');
  }, []);

  const resetDemo = useCallback(() => {
    if (isCloud) return;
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
    return out;
  }, [loadAll, upsertMany]);

  const isHost = me?.role === 'host';
  const isStaff = !!me && me.role !== 'participant';
  const can = useCallback((p: Perm) => !!me && (me.role === 'host' || me.perms.includes(p)), [me]);

  const value: Ctx = {
    db, me, stage, cloud: isCloud, isHost, isStaff, can, upsert, upsertMany, remove, log, toasts, toast,
    markAttendance, checkIn, demoLogin, loginWithInvite, sendMagicLink, claimInvite, signOut, resetDemo,
    uploadFile, fileUrl, importRoster,
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
