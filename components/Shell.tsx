'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell, CalendarClock, ClipboardCheck, Gavel, Home, LayoutGrid, LogOut, Map as MapIcon, Megaphone,
  PackageSearch, Phone, ScrollText, Ticket, Users, UserRound,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, fmtDT, isMoment, relTime, visibleAnnouncements } from '@/lib/utils';
import { firedMap, markFired, mutedMap, remindersFor, showNotif } from '@/lib/notify';
import { Avatar, Btn, Chip, Modal } from './ui';
import { enablePush, pushEnabled, pushSupported, isIOSBrowserTab } from '@/lib/push';

export type Screen = 'home' | 'schedule' | 'map' | 'tickets' | 'more' | 'attendance' | 'contentions' | 'notices' | 'lostfound' | 'contacts' | 'people' | 'audit' | 'me';

export const NAV: { id: Screen; label: string; icon: React.ReactNode; color: string; main?: boolean; staff?: boolean; host?: boolean }[] = [
  { id: 'home', label: 'Home', icon: <Home size={20} />, color: '#ff6a00', main: true },
  { id: 'schedule', label: 'Schedule', icon: <CalendarClock size={20} />, color: '#ff6a00', main: true },
  { id: 'map', label: 'Live Map', icon: <MapIcon size={20} />, color: '#ff8a1f', main: true },
  { id: 'tickets', label: 'Tickets', icon: <Ticket size={20} />, color: '#ffa040', main: true },
  { id: 'attendance', label: 'Attendance', icon: <ClipboardCheck size={20} />, color: '#ff6a00' },
  { id: 'contentions', label: 'Contentions', icon: <Gavel size={20} />, color: '#ff3b00' },
  { id: 'notices', label: 'Announcements', icon: <Megaphone size={20} />, color: '#ff8a1f' },
  { id: 'lostfound', label: 'Lost & Found', icon: <PackageSearch size={20} />, color: '#ff8a1f' },
  { id: 'contacts', label: 'Contacts', icon: <Phone size={20} />, color: '#ff8a1f' },
  { id: 'people', label: 'People', icon: <Users size={20} />, color: '#ff8a1f', staff: true },
  { id: 'audit', label: 'Audit log', icon: <ScrollText size={20} />, color: '#ff8a1f', host: true },
  { id: 'me', label: 'Profile', icon: <UserRound size={20} />, color: '#ff6a00' },
];

export function ToastHost() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[90] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div key={t.id} className={cx('animate-slideUp rounded border-l-4 bg-[#111] px-4 py-3 text-sm font-semibold', t.kind === 'err' ? 'border-[#ff3b00] text-[#ff3b00]' : t.kind === 'ok' ? 'border-[#ff6a00] text-white' : 'border-white/40 text-white')}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

export default function Shell({ screen, go, children }: { screen: Screen; go: (s: Screen) => void; children: React.ReactNode }) {
  const { me, db, isStaff, isHost, signOut, cloud, toast } = useStore();
  const [bell, setBell] = useState(false);
  const [tick, setTick] = useState(0);

  // register service worker once
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => {});
    // dev chunk names don't change between edits, so a cache-first worker would keep serving old code
    else navigator.serviceWorker.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister()));
  }, []);

  const myEvents = useMemo(() => {
    if (!me) return [];
    const ids = new Set(db.event_participants.filter((p) => p.user_id === me.id).map((p) => p.event_id));
    return db.events.filter((e) => ids.has(e.id));
  }, [db.events, db.event_participants, me]);

  // reminder engine (24h / 2h / 30m before reporting time). Fires while app/PWA is alive; use web-push for background (see README).
  useEffect(() => {
    const run = () => {
      const now = Date.now(); const fired = firedMap(); const muted = mutedMap();
      myEvents.forEach((ev) => {
        if (muted[ev.id]) return;
        remindersFor(ev).forEach((r) => {
          if (r.at <= now && now - r.at < 10 * 6e4 && !fired[r.id]) {
            markFired(r.id);
            const body = isMoment(ev) ? `${ev.title} · ${relTime(ev.start_time, now)}` : `${ev.title} · report ${relTime(ev.reporting_time, now)} at ${ev.venue}`;
            showNotif(`${r.label}`, body, r.id).then((ok) => { if (!ok) toast(`${r.label}: ${ev.title}`, 'info'); });
          }
        });
      });
      setTick((t) => t + 1);
    };
    run();
    const i = setInterval(run, 20000);
    return () => clearInterval(i);
  }, [myEvents, toast]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    const muted = mutedMap();
    return myEvents.filter((e) => !muted[e.id]).flatMap(remindersFor).filter((r) => r.at > now).sort((a, b) => a.at - b.at).slice(0, 6)
      .map((r) => ({ ...r, ev: myEvents.find((e) => e.id === r.eventId)! }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myEvents, tick]);

  const notices = me ? visibleAnnouncements(db.announcements, me) : [];
  const urgent = notices.filter((a) => a.priority === 'urgent').length;
  const nav = NAV.filter((n) => (!n.staff || isStaff) && (!n.host || isHost));
  const sideNav = nav;
  const bottom = NAV.filter((n) => n.main).concat([{ id: 'more', label: 'More', icon: <LayoutGrid size={20} />, color: '#ff8a1f' }]);
  const moreActive = !NAV.filter((n) => n.main).some((n) => n.id === screen);

  const Logo = () => (
    <button onClick={() => go('home')} className="flex items-center gap-2.5">
      <img src="/logo.jpg" alt="IICM 9.0" className="h-9 w-9 rounded-lg object-cover ring-1 ring-white/15" />
      <span className="text-lg font-extrabold uppercase tracking-tight">IICM-<span className="text-[#ff6a00]">DHARWAD</span></span>
    </button>
  );
  const BellBtn = () => (
    <button onClick={() => setBell(true)} className="tap relative grid h-10 w-10 place-items-center border border-white/20 hover:border-[#ff6a00]" aria-label="Notifications">
      <Bell size={18} />{(upcoming.length > 0 || urgent > 0) && <span className="absolute right-1.5 top-1.5 h-2 w-2 bg-[#ff6a00]" />}
    </button>
  );

  return (
    <div className="min-h-dvh lg:pl-60">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-white/10 bg-black p-4 lg:flex">
        <div className="mb-8 px-2 pt-2"><Logo /></div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto">
          {sideNav.map((n) => {
            const active = screen === n.id;
            return (
              <button key={n.id} onClick={() => go(n.id)}
                className={cx('tap flex w-full items-center gap-3 border-l-2 px-3 py-2.5 text-sm font-bold uppercase tracking-wide transition', active ? 'border-[#ff6a00] bg-[#ff6a00]/10 text-[#ff6a00]' : 'border-transparent text-white/50 hover:text-white')}>
                {n.icon}{n.label}
                {n.id === 'notices' && urgent > 0 && <span className="ml-auto h-2 w-2 bg-[#ff6a00]" />}
              </button>
            );
          })}
        </nav>
        {me && (
          <div className="mt-3 flex items-center gap-3 border border-white/10 p-3">
            <Avatar name={me.name} hue={me.avatar_hue} size={36} ring="#ff6a00" />
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{me.name}</div><div className="text-[11px] uppercase tracking-wider text-white/45">{me.role.replace('_', ' ')}</div></div>
            <button onClick={signOut} className="tap text-white/40 hover:text-[#ff6a00]" aria-label="Sign out"><LogOut size={17} /></button>
          </div>
        )}
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-black px-4 pb-3 pt-[max(env(safe-area-inset-top),.75rem)] lg:hidden">
        <Logo />
        <div className="flex items-center gap-2">
          {/* cloud indicator */}
          <BellBtn />
          {me && <button onClick={() => go('me')}><Avatar name={me.name} hue={me.avatar_hue} size={40} ring="#ff6a00" /></button>}
        </div>
      </header>

      {/* desktop top-right */}
      <div className="fixed right-6 top-5 z-30 hidden items-center gap-2 lg:flex">
        {/* cloud indicator */}
        <BellBtn />
      </div>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 lg:px-8 lg:pb-16 lg:pt-8">
        <PushPrompt />
        <div key={screen} className="animate-slideUp">{children}</div>
      </main>

      {/* mobile bottom nav */}
      <nav className="safe-b fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-white/15 bg-black lg:hidden">
        {bottom.map((n) => {
          const active = n.id === 'more' ? moreActive : screen === n.id;
          return (
            <button key={n.id} onClick={() => go(n.id)} className="tap relative flex flex-1 flex-col items-center gap-1 pb-1.5 pt-3">
              {active && <span className="absolute inset-x-4 top-0 h-[3px] bg-[#ff6a00]" />}
              <span className={active ? 'text-[#ff6a00]' : 'text-white/45'}>{n.icon}</span>
              <span className={cx('text-[10px] font-bold uppercase tracking-wider', active ? 'text-white' : 'text-white/40')}>{n.label}</span>
            </button>
          );
        })}
      </nav>

      <Modal open={bell} onClose={() => setBell(false)} title="Reminders & alerts">
        <div className="space-y-5">
          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">Upcoming reminders</div>
            {upcoming.length === 0 && <p className="text-sm text-white/45">Nothing scheduled — you&apos;re all clear.</p>}
            <div className="space-y-2">
              {upcoming.map((r) => (
                <button key={r.id} onClick={() => { setBell(false); go('schedule'); }} className="tap flex w-full items-center gap-3 rounded-2xl bg-white/[.06] p-3 text-left">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-neon-pink/20 text-neon-pink"><Bell size={17} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.ev.title}</span><span className="text-xs text-white/50">{r.label} · {fmtDT(new Date(r.at).toISOString())}</span></span>
                </button>
              ))}
            </div>
          </section>
          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">Latest announcements</div>
            <div className="space-y-2">
              {notices.slice(0, 3).map((a) => (
                <div key={a.id} className="rounded-2xl bg-white/[.06] p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">{a.priority === 'urgent' && <Chip color="#ff3b00">URGENT</Chip>}{a.title}</div>
                  <p className="mt-1 text-xs text-white/50">{a.body}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </Modal>
      <ToastHost />
    </div>
  );
}

function PushPrompt() {
  const { me, cloud, toast } = useStore();
  const [state, setState] = useState<'hidden' | 'ask' | 'ios'>('hidden');
  useEffect(() => {
    if (!cloud || !me) return;
    (async () => {
      if (isIOSBrowserTab()) { setState('ios'); return; }
      if (!pushSupported()) return;
      if (await pushEnabled()) { enablePush(me.id); return; } // refresh subscription silently
      if (Notification.permission !== 'denied') setState('ask');
    })();
  }, [cloud, me]);
  if (state === 'hidden' || !me) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-[#ff6a00] bg-[#ff6a00]/10 p-3">
      <div className="text-sm"><b className="uppercase">{state === 'ios' ? 'Install to get alerts' : 'Turn on alerts'}</b><br /><span className="text-white/60">{state === 'ios' ? 'Safari → Share → Add to Home Screen, then open it from there.' : 'Reporting reminders, urgent notices, common points and SOS — even when the app is closed.'}</span></div>
      {state === 'ask' && <Btn size="sm" onClick={async () => { const e = await enablePush(me.id); if (e) toast(e, 'err'); else { toast('Alerts on'); setState('hidden'); } }}>Enable</Btn>}
    </div>
  );
}
