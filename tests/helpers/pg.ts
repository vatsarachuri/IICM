/**
 * Loads supabase/schema.sql into an in-process Postgres (PGlite) with minimal stand-ins for
 * Supabase's `auth` and `storage` schemas, so RLS policies and RPCs can be tested for real.
 */
import { Blob as NodeBlob } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

export const ID = {
  host: '00000000-0000-4000-8000-000000000001',
  reviewer: '00000000-0000-4000-8000-000000000002',
  admin: '00000000-0000-4000-8000-000000000003', // POC with only the 'people' permission
  meet: '00000000-0000-4000-8000-000000000004', // POC with attendance + meeting_points
  member: '00000000-0000-4000-8000-000000000005',
  coord: '00000000-0000-4000-8000-000000000006',
  events: '00000000-0000-4000-8000-000000000007',
  club: '00000000-0000-4000-8000-0000000000c1',
  club2: '00000000-0000-4000-8000-0000000000c2',
};
export type Who = Exclude<keyof typeof ID, 'club' | 'club2'>;
/** auth.users id for a profile: same uuid with a different prefix. */
export const authId = (who: Who) => ID[who].replace(/^0/, 'a');
export const email = (who: Who) => `${who}@test.local`;

const PEOPLE: [Who, string, string[], string][] = [
  ['host', 'host', ['attendance', 'travel', 'contentions', 'announce', 'meeting_points', 'events', 'people'], ID.club],
  ['reviewer', 'poc', ['contentions'], ID.club],
  ['admin', 'poc', ['people'], ID.club],
  ['meet', 'poc', ['attendance', 'meeting_points'], ID.club],
  ['member', 'participant', [], ID.club],
  ['coord', 'club_coordinator', ['attendance'], ID.club],
  ['events', 'poc', ['events'], ID.club],
];

export async function createDb() {
  // jsdom's Blob has no arrayBuffer(), which PGlite needs while booting.
  globalThis.Blob = NodeBlob as unknown as typeof Blob;
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    -- Supabase keeps pgcrypto in the "extensions" schema, not in "public".
    create schema extensions;
    create extension pgcrypto schema extensions;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    create publication supabase_realtime;
  `);
  await db.exec(readFileSync(resolve(process.cwd(), 'supabase/schema.sql'), 'utf8'));
  await db.exec(`
    grant usage on schema public, auth, storage, extensions to anon, authenticated;
    grant all on all tables in schema public, storage to anon, authenticated;
  `);
  await db.query('insert into clubs (id, name) values ($1, $2), ($3, $4)', [ID.club, 'Udghosh', ID.club2, 'Quiz']);
  for (const [who, role, perms, club] of PEOPLE) {
    await db.query('insert into auth.users (id) values ($1)', [authId(who)]);
    await db.query(
      'insert into profiles (id, auth_id, name, email, role, perms, club_id, claimed) values ($1,$2,$3,$4,$5,$6,$7,true)',
      [ID[who], authId(who), who, email(who), role, perms, club],
    );
  }
  return db;
}

type Tx = Parameters<Parameters<PGlite['transaction']>[0]>[0];

/** Run statements exactly as a signed-in API user would: `authenticated` role + JWT claims. */
export function as<T>(db: PGlite, who: Who, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: authId(who), email: email(who) })]);
    await tx.exec('set local role authenticated');
    return fn(tx);
  }) as Promise<T>;
}

export async function one<T = Record<string, unknown>>(db: PGlite, sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows[0];
}
