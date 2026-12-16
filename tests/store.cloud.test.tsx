// @vitest-environment jsdom
/** Cloud mode: the real store, signed in as different people, against the real schema. */
import { PGlite } from '@electric-sql/pglite';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb, ID, one, Who } from './helpers/pg';
import { fakeSupabase, FakeOptions } from './helpers/fakeSupabase';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase', () => ({ get supabase() { return holder.client; }, isCloud: true }));
import { StoreProvider, useStore } from '@/lib/store';

let pg: PGlite;
let store: ReturnType<typeof useStore>;
beforeAll(async () => {
  pg = await createDb();
  const uid = '00000000-0000-4000-8000-0000000000';
  await pg.query(`insert into contentions (id, submitted_by, target_iit, event_name, description, occurred_at) values ('${uid}11', $1, 'IIT Bombay', 'Quiz', 'd', now())`, [ID.member]);
  await pg.query(`insert into sos_alerts (id, user_id) values ('${uid}12', $1)`, [ID.member]);
  await pg.query(`insert into lost_found (id, kind, title, reported_by) values ('${uid}13', 'lost', 'Bag', $1)`, [ID.member]);
  await pg.query(`insert into att_sessions (id, title, code) values ('${uid}14', 'All hands', 'ALLH01')`);
});
afterEach(() => cleanup());

function Probe() { store = useStore(); return null; }
async function signIn(who: Who, opts?: FakeOptions) {
  holder.client = fakeSupabase(pg, who, opts);
  render(<StoreProvider><Probe /></StoreProvider>);
  await waitFor(() => expect(store.stage).toBe('in'), { timeout: 5000 });
}
const eventually = (fn: () => Promise<void>) => waitFor(fn, { timeout: 2000, interval: 30 });

describe('writes reach the database', () => {
  it('a reviewer can change the status of someone else\'s contention', async () => {
    await signIn('reviewer');
    act(() => store.upsert('contentions', { ...store.db.contentions[0], status: 'under_review' }));
    await eventually(async () => expect((await one<{ status: string }>(pg, 'select status from contentions')).status).toBe('under_review'));
  });

  it('the host can resolve another member\'s SOS', async () => {
    await signIn('host');
    act(() => store.upsert('sos_alerts', { ...store.db.sos_alerts[0], resolved: true }));
    await eventually(async () => expect((await one<{ resolved: boolean }>(pg, 'select resolved from sos_alerts')).resolved).toBe(true));
  });

  it('the host can resolve another member\'s lost item', async () => {
    await signIn('host');
    act(() => store.upsert('lost_found', { ...store.db.lost_found[0], resolved: true }));
    await eventually(async () => expect((await one<{ resolved: boolean }>(pg, 'select resolved from lost_found')).resolved).toBe(true));
  });

  it('a non-host action is recorded in the audit log', async () => {
    await signIn('member');
    act(() => store.log('sos.raise', 'from a member'));
    await eventually(async () => expect((await one<{ n: number }>(pg, `select count(*)::int as n from audit_logs where detail = 'from a member'`)).n).toBe(1));
  });

  it('a new event is saved before its participants, even on a slow network', async () => {
    await signIn('events', { delay: (table) => (table === 'events' ? 80 : 0) });
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    act(() => {
      store.upsert('events', { id, title: 'Slow', category: 'General', club_id: null, start_time: now, end_time: now, reporting_time: now, venue: 'v', city: 'Mandi', coordinator: '', instructions: '' });
      store.upsertMany('event_participants', [{ id: crypto.randomUUID(), event_id: id, user_id: ID.member }]);
    });
    await eventually(async () => expect((await one<{ n: number }>(pg, 'select count(*)::int as n from event_participants where event_id = $1', [id])).n).toBe(1));
  });

  it('a change the server refuses is rolled back on screen', async () => {
    await signIn('coord');
    act(() => store.upsert('att_sessions', { ...store.db.att_sessions[0], open: false }));
    await waitFor(() => {
      expect(store.toasts.some((t) => t.kind === 'err')).toBe(true);
      expect(store.db.att_sessions[0].open).toBe(true);
    }, { timeout: 2000 });
  });
});

describe('offline', () => {
  it('a registered member who opens the app without network sees their saved data, not the invite screen', async () => {
    await signIn('member');
    await new Promise((r) => setTimeout(r, 500)); // let the snapshot be written
    cleanup();
    await signIn('member', { offline: true });
    expect(store.me?.id).toBe(ID.member);
    expect(store.db.clubs.length).toBeGreaterThan(0);
  });
});
