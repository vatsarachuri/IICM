// @vitest-environment jsdom
/** Demo mode: the real screens, driven the way a user would. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LS_DB, LS_ME, StoreProvider, useStore } from '@/lib/store';
import { buildSeed } from '@/lib/seed';
import type { DB } from '@/lib/types';

vi.mock('next/dynamic', () => ({ default: () => () => null })); // the Leaflet canvas
import Page from '@/app/page';
import Shell from '@/components/Shell';
import MapScreen from '@/components/MapScreen';
import Schedule from '@/components/Schedule';
import Attendance from '@/components/Attendance';
import HomeScreen from '@/components/Home';
import Tickets from '@/components/Tickets';
import Contentions from '@/components/Contentions';
import { People } from '@/components/Misc';

const DB_KEY = LS_DB;
const ME_KEY = LS_ME;
let store: ReturnType<typeof useStore>;
function Probe() { store = useStore(); return null; }

function seed(meId: string, edit?: (db: DB) => void) {
  const { db } = buildSeed();
  edit?.(db);
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  localStorage.setItem(ME_KEY, meId);
  return db;
}
/** Mount screens the way app/page.tsx does: only once somebody is signed in. */
function Gate({ children }: { children: React.ReactNode }) { return useStore().me ? <>{children}</> : null; }
const mount = (ui: React.ReactNode) => render(<StoreProvider><Probe /><Gate>{ui}</Gate></StoreProvider>);
/** A plain participant who is in Udghosh (club-1). */
const MEMBER = 'u-41';

let gps: ((p: { coords: { latitude: number; longitude: number; accuracy: number } }) => void) | null;
let gpsErr: ((e: { code: number }) => void) | null;
beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
  window.scrollTo = () => {};
  gps = null; gpsErr = null;
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: (ok: typeof gps, bad: typeof gpsErr) => { gps = ok; gpsErr = bad; return 1; },
      clearWatch: () => { gps = null; gpsErr = null; },
      getCurrentPosition: () => {},
    },
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

const fix = (lat = 31.7) => act(() => gps?.({ coords: { latitude: lat, longitude: 76.9, accuracy: 10 } }));
const shareToggle = () => screen.getByRole('switch', { name: 'Share location' });
const myLoc = () => store.db.locations.find((l) => l.id === MEMBER);

describe('live location', () => {
  it('stops after the chosen duration instead of extending on every GPS update', () => {
    vi.useFakeTimers();
    seed(MEMBER);
    mount(<Shell screen="map" go={() => {}}><MapScreen /></Shell>);
    fireEvent.click(shareToggle());
    fix();
    const until = new Date(myLoc()!.expires_at).getTime();
    act(() => { vi.advanceTimersByTime(3 * 36e5); });
    fix(31.71);
    expect(new Date(myLoc()!.expires_at).getTime()).toBe(until);
    act(() => { vi.advanceTimersByTime(2 * 36e5); });
    fix(31.72);
    expect(gps).toBeNull();
  });

  it('keeps updating after the member leaves the map screen', () => {
    vi.useFakeTimers();
    seed(MEMBER);
    function App({ onMap }: { onMap: boolean }) { return <Shell screen={onMap ? 'map' : 'home'} go={() => {}}>{onMap ? <MapScreen /> : <p>home</p>}</Shell>; }
    const view = mount(<App onMap />);
    fireEvent.click(shareToggle());
    fix();
    view.rerender(<StoreProvider><Probe /><Gate><App onMap={false} /></Gate></StoreProvider>);
    act(() => { vi.advanceTimersByTime(20000); });
    fix(31.99);
    expect(myLoc()!.lat).toBe(31.99);
  });

  it('works again when sharing is switched off and straight back on', () => {
    seed(MEMBER);
    mount(<Shell screen="map" go={() => {}}><MapScreen /></Shell>);
    fireEvent.click(shareToggle()); fix();
    fireEvent.click(shareToggle());
    expect(myLoc()).toBeUndefined();
    fireEvent.click(shareToggle()); fix();
    expect(myLoc()).toBeDefined();
  });

  it('survives a temporary GPS timeout', () => {
    seed(MEMBER);
    mount(<Shell screen="map" go={() => {}}><MapScreen /></Shell>);
    fireEvent.click(shareToggle()); fix();
    act(() => gpsErr?.({ code: 3 }));
    expect(gps).not.toBeNull();
  });

  it('is removed on sign-out', () => {
    seed(MEMBER);
    mount(<Shell screen="map" go={() => {}}><MapScreen /></Shell>);
    fireEvent.click(shareToggle()); fix();
    act(() => store.signOut());
    expect(myLoc()).toBeUndefined();
  });
});

describe('forms do not crash on a cleared date', () => {
  it('saving an event with an empty start time', () => {
    seed('u-1');
    mount(<Schedule />);
    fireEvent.click(screen.getByRole('button', { name: 'Event' }));
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'X' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Y' } });
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '' } });
    expect((screen.getByRole('button', { name: 'Save event' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('attendance', () => {
  const otherClubSession = (db: DB) => {
    db.att_sessions.push({ id: 'q1', title: 'Quiz-only roll call', event_id: null, scope: 'club', club_id: 'club-2', created_by: 'u-1', created_at: new Date().toISOString(), code: 'QUIZ01', expires_at: null, open: true });
  };

  it('does not count another club\'s roll call against a member', () => {
    seed(MEMBER, otherClubSession);
    mount(<Attendance />);
    expect(screen.queryByText('Quiz-only roll call')).toBeNull();
    expect(screen.getByText(/of 3 roll calls/)).toBeTruthy();
  });

  it('a club coordinator cannot close or re-code a contingent-wide session', () => {
    const { db: raw } = buildSeed();
    const coordId = raw.profiles.find((p) => (p.role === 'club_coordinator' || p.role === 'poc') && p.perms.includes('attendance'))!.id;
    const db = seed(coordId, otherClubSession);
    expect(['club_coordinator', 'poc']).toContain(db.profiles.find((p) => p.id === coordId)!.role);
    mount(<Attendance />);
    fireEvent.click(screen.getByRole('button', { name: /Mandi arrival roll call/ }));
    expect(screen.queryByRole('button', { name: /New code/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('a scanned QR link checks in once, not again on every visit to the screen', async () => {
    seed(MEMBER);
    window.history.replaceState({}, '', '/?checkin=MND26Z');
    render(<Page />);
    const mine = () => JSON.parse(localStorage.getItem(DB_KEY)!).attendance.filter((a: { session_id: string; user_id: string }) => a.session_id === 's3' && a.user_id === MEMBER);
    await waitFor(() => expect(mine()).toHaveLength(1));
    await waitFor(() => expect(screen.getByText(/Checked in/)).toBeTruthy());
    const stamped = mine()[0].marked_at;
    const go = (hash: string) => act(() => { window.location.hash = hash; window.dispatchEvent(new Event('hashchange')); });
    await go('home');
    await new Promise((r) => setTimeout(r, 30));
    await go('attendance');
    await new Promise((r) => setTimeout(r, 450));
    expect(mine()[0].marked_at).toBe(stamped);
  });
});

describe('home screen', () => {
  it('does not show a participant announcements meant for another club', () => {
    seed(MEMBER, (db) => db.announcements.push({ id: 'x', title: 'Quiz club secret', body: 'b', priority: 'urgent', club_id: 'club-2', created_by: 'u-1', created_at: new Date().toISOString() }));
    mount(<HomeScreen go={() => {}} />);
    expect(screen.queryByText('Quiz club secret')).toBeNull();
  });

  it('shows an event that has started as live, not as a countdown running upwards', () => {
    seed(MEMBER, (db) => {
      const mine = db.event_participants.find((p) => p.user_id === MEMBER)!;
      const e = db.events.find((x) => x.id === mine.event_id)!;
      e.start_time = new Date(Date.now() - 6e5).toISOString();
      e.end_time = new Date(Date.now() + 36e5).toISOString();
    });
    mount(<HomeScreen go={() => {}} />);
    expect(screen.getByText(/happening now/i)).toBeTruthy();
  });
});

describe('travel', () => {
  const manage = () => { fireEvent.click(screen.getByRole('button', { name: /Manage travel/ })); };

  it('deleting a leg needs a labelled button and a confirmation, and removes its tickets', () => {
    seed('u-1');
    window.confirm = vi.fn(() => true);
    mount(<Tickets />);
    manage();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Dharwad → Hubballi' }));
    expect(window.confirm).toHaveBeenCalled();
    expect(store.db.travel_legs.some((l) => l.id === 'L1')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Hubballi → Hazrat Nizamuddin' }));
    expect(store.db.tickets.some((t) => t.leg_id === 'L2')).toBe(false);
  });

  it('assigning a ticket again for the same journey replaces it', async () => {
    seed('u-1');
    mount(<Tickets />);
    manage();
    fireEvent.click(screen.getByRole('button', { name: 'Assign ticket' }));
    const dialog = screen.getByRole('dialog');
    const member = store.db.profiles.find((p) => p.id === MEMBER)!;
    fireEvent.change(within(dialog).getByPlaceholderText('Search by name…'), { target: { value: member.name } });
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(member.name) }));
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'L2' } });
    fireEvent.change(within(dialog).getByLabelText('Seat'), { target: { value: '99' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assign ticket' }));
    await waitFor(() => {
      const mine = store.db.tickets.filter((t) => t.user_id === MEMBER && t.leg_id === 'L2');
      expect(mine.map((t) => t.seat)).toEqual(['99']);
    });
  });
});

describe('contention seal', () => {
  it('changes when the evidence file content changes', async () => {
    const hashes: string[] = [];
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-25T10:00:00Z'));
    for (const content of ['original photo', 'doctored photo']) {
      localStorage.clear();
      seed(MEMBER, (db) => { db.contentions = []; });
      const view = mount(<Contentions />);
      fireEvent.click(screen.getByRole('button', { name: 'File' }));
      fireEvent.change(screen.getByPlaceholderText('Event name'), { target: { value: 'Quiz' } });
      fireEvent.change(screen.getByLabelText(/What happened/), { target: { value: 'A long enough description of it.' } });
      fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File([content], 'p.jpg', { type: 'image/jpeg' })] } });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: /Seal & submit/ }));
      await waitFor(() => expect(store.db.contentions).toHaveLength(1));
      hashes.push(store.db.contentions[0].integrity_hash);
      view.unmount();
    }
    expect(hashes[0]).not.toBe(hashes[1]);
  });
});

describe('people', () => {
  it('removes a POC\'s permissions when they are made a participant again', () => {
    const db = seed('u-1');
    const poc = db.profiles.find((p) => p.role === 'poc')!;
    mount(<People />);
    fireEvent.change(screen.getByPlaceholderText('Search name…'), { target: { value: poc.name } });
    fireEvent.click(screen.getByText(poc.name));
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'participant' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(store.db.profiles.find((p) => p.id === poc.id)!.perms).toEqual([]);
  });
});

describe('service worker', () => {
  it('is not registered by the dev server, where it would serve stale code', () => {
    const register = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register, getRegistration: async () => undefined } });
    vi.stubEnv('NODE_ENV', 'development');
    seed(MEMBER);
    mount(<Shell screen="home" go={() => {}}><p /></Shell>);
    expect(register).not.toHaveBeenCalled();
  });
});
