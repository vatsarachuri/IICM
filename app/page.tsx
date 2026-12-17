'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { StoreProvider, useStore } from '@/lib/store';
import Login from '@/components/Login';
import Shell, { Screen } from '@/components/Shell';
import HomeScreen from '@/components/Home';
import Schedule from '@/components/Schedule';
import MapScreen from '@/components/MapScreen';
import Tickets from '@/components/Tickets';
import Attendance from '@/components/Attendance';
import Contentions from '@/components/Contentions';
import { Audit, Contacts, LostFoundScreen, MoreHub, Me, Notices, People } from '@/components/Misc';
import { ToastHost } from '@/components/Shell';

const SCREENS: Screen[] = ['home', 'schedule', 'map', 'tickets', 'more', 'attendance', 'contentions', 'notices', 'lostfound', 'contacts', 'people', 'audit', 'me'];

function App() {
  const { stage, me, isStaff, isHost } = useStore();
  const [screen, setScreen] = useState<Screen>('home');
  const [checkin, setCheckin] = useState<string | undefined>();

  useEffect(() => {
    const h = window.location.hash.replace('#', '') as Screen;
    if (SCREENS.includes(h)) setScreen(h);
    const code = new URLSearchParams(window.location.search).get('checkin');
    if (code) { setCheckin(code.toUpperCase()); setScreen('attendance'); window.history.replaceState({}, '', '/#attendance'); }
    const onHash = () => { const x = window.location.hash.replace('#', '') as Screen; if (SCREENS.includes(x)) setScreen(x); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((s: Screen) => { setScreen(s); window.location.hash = s; window.scrollTo({ top: 0 }); }, []);

  if (stage !== 'in' || !me) return <><Login /><ToastHost /></>;

  // route guards (UI-level; real enforcement lives in Supabase RLS)
  let s = screen;
  if ((s === 'people' && !isStaff) || (s === 'audit' && !isHost)) s = 'home';

  return (
    <Shell screen={s} go={go}>
      {s === 'home' && <HomeScreen go={go} />}
      {s === 'schedule' && <Schedule />}
      {s === 'map' && <MapScreen />}
      {s === 'tickets' && <Tickets />}
      {s === 'more' && <MoreHub go={go} />}
      {s === 'attendance' && <Attendance initialCode={checkin} onCodeUsed={() => setCheckin(undefined)} />}
      {s === 'contentions' && <Contentions />}
      {s === 'notices' && <Notices />}
      {s === 'lostfound' && <LostFoundScreen />}
      {s === 'contacts' && <Contacts />}
      {s === 'people' && <People />}
      {s === 'audit' && <Audit />}
      {s === 'me' && <Me />}
    </Shell>
  );
}

export default function Page() {
  return (
    <StoreProvider>
      <App />
    </StoreProvider>
  );
}
