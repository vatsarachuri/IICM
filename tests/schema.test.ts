import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { as, createDb, ID, one } from './helpers/pg';

let db: PGlite;
beforeAll(async () => { db = await createDb(); });

const contention = (id: string, status = 'submitted') =>
  `insert into contentions (id, submitted_by, target_iit, event_name, description, occurred_at, status)
   values ('${id}', '${ID.member}', 'IIT Bombay', 'Quiz', 'original description', now(), '${status}')`;

describe('privilege escalation', () => {
  it('a member cannot grant themselves permissions', async () => {
    await as(db, 'member', (tx) => tx.query(`update profiles set perms = array['people'] where id = $1`, [ID.member])).catch(() => {});
    expect((await one<{ perms: string[] }>(db, 'select perms from profiles where id = $1', [ID.member])).perms).toEqual([]);
  });

  it('the people permission cannot promote anyone to host', async () => {
    await expect(as(db, 'admin', (tx) => tx.query(`update profiles set role = 'host' where id = $1`, [ID.admin]))).rejects.toThrow();
  });

  it('the people permission cannot create a profile with permissions', async () => {
    await expect(as(db, 'admin', (tx) => tx.query(`insert into profiles (name, role, perms) values ('x', 'host', array['people'])`))).rejects.toThrow();
  });

  it('the people permission cannot change the login email of a staff member', async () => {
    await expect(as(db, 'admin', (tx) => tx.query(`update profiles set email = 'evil@test.local' where id = $1`, [ID.host]))).rejects.toThrow();
  });

  it('the people permission can still edit ordinary details', async () => {
    await as(db, 'admin', (tx) => tx.query(`update profiles set bus = 'Bus 3' where id = $1`, [ID.member]));
    expect((await one<{ bus: string }>(db, 'select bus from profiles where id = $1', [ID.member])).bus).toBe('Bus 3');
  });

  it('the host can change roles', async () => {
    await as(db, 'host', (tx) => tx.query(`update profiles set role = 'poc', perms = array['travel'] where id = $1`, [ID.coord]));
    expect((await one<{ role: string }>(db, 'select role from profiles where id = $1', [ID.coord])).role).toBe('poc');
    await db.query(`update profiles set role = 'club_coordinator', perms = array['attendance'] where id = $1`, [ID.coord]);
  });
});

describe('contention evidence is append-only', () => {
  const id = '00000000-0000-4000-8000-0000000000d1';
  it('a reviewer can change status but not rewrite the report', async () => {
    await as(db, 'member', (tx) => tx.query(contention(id)));
    await as(db, 'reviewer', (tx) => tx.query(`update contentions set status = 'verified', review_note = 'ok' where id = $1`, [id]));
    await expect(as(db, 'reviewer', (tx) => tx.query(`update contentions set description = 'rewritten' where id = $1`, [id]))).rejects.toThrow();
  });

  it('a new report cannot start out already verified', async () => {
    await expect(as(db, 'member', (tx) => tx.query(contention('00000000-0000-4000-8000-0000000000d2', 'verified')))).rejects.toThrow();
  });
});

describe('features that depend on the policies and RPCs', () => {
  it('whoever may set common points can publish the matching urgent notice', async () => {
    await as(db, 'meet', (tx) => tx.query(
      `insert into announcements (title, priority, created_by) values ('Common point', 'urgent', $1)`, [ID.meet]));
  });

  it('the host can import a roster when pgcrypto lives in the extensions schema', async () => {
    const res = await as(db, 'host', (tx) => tx.query<{ code: string }>(
      `select * from import_roster($1::jsonb)`, [JSON.stringify([{ name: 'New Person', email: 'n@test.local', club: 'Quiz' }])]));
    expect(res.rows[0].code).toMatch(/^ITD-/);
  });

  it('an invite can be claimed once, only by the matching email', async () => {
    await db.query(`insert into profiles (id, name, email) values ('00000000-0000-4000-8000-0000000000e1', 'Late', 'late@test.local')`);
    await db.query(`insert into invites (profile_id, code) values ('00000000-0000-4000-8000-0000000000e1', 'LATE-1')`);
    await expect(as(db, 'member', (tx) => tx.query(`select claim_invite('LATE-1')`))).rejects.toThrow(/does not match/);
  });

  it('check-in works, and is refused for another club', async () => {
    await db.query(`insert into att_sessions (title, code, scope, club_id) values ('Mine', 'MINE01', 'club', $1), ('Other', 'OTHR01', 'club', $2)`, [ID.club, ID.club2]);
    await as(db, 'member', (tx) => tx.query(`select check_in('mine01')`));
    await expect(as(db, 'member', (tx) => tx.query(`select check_in('OTHR01')`))).rejects.toThrow(/another club/);
  });

  it('a member cannot read other members\' tickets or the audit log', async () => {
    await db.query(`insert into travel_legs (id, label, origin, destination, departure, arrival) values ('00000000-0000-4000-8000-0000000000f1','L','a','b',now(),now())`);
    await db.query(`insert into tickets (user_id, leg_id) values ($1, '00000000-0000-4000-8000-0000000000f1')`, [ID.host]);
    expect((await as(db, 'member', (tx) => tx.query('select * from tickets'))).rows).toHaveLength(0);
    expect((await as(db, 'member', (tx) => tx.query('select * from audit_logs'))).rows).toHaveLength(0);
  });
});
