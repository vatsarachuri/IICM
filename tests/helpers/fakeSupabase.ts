/**
 * The slice of the supabase-js client the app uses, backed by PGlite. Statements are shaped like the
 * ones PostgREST generates, so upsert / insert / update hit the same RLS checks they would in production.
 */
import type { PGlite } from '@electric-sql/pglite';
import { as, authId, Who } from './pg';

export interface FakeOptions {
  /** artificial network latency per write, to expose ordering bugs */
  delay?: (table: string, op: string) => number;
  /** simulate being offline: every request fails */
  offline?: boolean;
}
type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };

export function fakeSupabase(db: PGlite, who: Who, opts: FakeOptions = {}) {
  const ident = (s: string) => `"${s.replace(/[^a-z0-9_]/gi, '')}"`;

  class Query implements PromiseLike<Result> {
    private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    private rows: Row[] = [];
    private filters: [string, unknown][] = [];
    private orderBy: string[] = [];
    private window: [number, number] | null = null;
    private single = false;
    private returning = false;
    private conflict = 'id';
    private ignore = false;
    constructor(private table: string) {}
    select() { if (this.op !== 'select') this.returning = true; return this; }
    insert(r: Row | Row[]) { this.op = 'insert'; this.rows = ([] as Row[]).concat(r); return this; }
    update(r: Row) { this.op = 'update'; this.rows = [r]; return this; }
    upsert(r: Row | Row[], o: { onConflict?: string; ignoreDuplicates?: boolean } = {}) {
      this.op = 'upsert'; this.rows = ([] as Row[]).concat(r); this.conflict = o.onConflict ?? 'id'; this.ignore = !!o.ignoreDuplicates; return this;
    }
    delete() { this.op = 'delete'; return this; }
    eq(col: string, v: unknown) { this.filters.push([col, v]); return this; }
    order(col: string) { this.orderBy.push(col); return this; }
    range(a: number, b: number) { this.window = [a, b]; return this; }
    maybeSingle() { this.single = true; return this; }

    private async run(): Promise<Result> {
      const ms = this.op === 'select' ? 0 : opts.delay?.(this.table, this.op) ?? 0;
      if (ms) await new Promise((r) => setTimeout(r, ms));
      if (opts.offline) return { data: null, error: { message: 'TypeError: Failed to fetch' } };
      const t = `public.${ident(this.table)}`;
      const cols = this.rows.length ? Object.keys(this.rows[0]).map(ident) : [];
      const params: unknown[] = [];
      const where = () => this.filters.length
        ? ' where ' + this.filters.map(([c, v]) => { params.push(v); return `${ident(c)} = $${params.length}`; }).join(' and ')
        : '';
      let sql = '';
      if (this.op === 'select') {
        let inner = `select * from ${t}${where()}`;
        if (this.orderBy.length) inner += ` order by ${this.orderBy.map(ident).join(', ')}`;
        if (this.window) inner += ` limit ${this.window[1] - this.window[0] + 1} offset ${this.window[0]}`;
        sql = `select coalesce(json_agg(x), '[]') as data from (${inner}) x`;
      } else if (this.op === 'delete') {
        sql = `delete from ${t}${where()}${this.returning ? ' returning id' : ''}`;
      } else if (this.op === 'update') {
        params.push(JSON.stringify(this.rows[0]));
        sql = `update ${t} set ${cols.map((c) => `${c} = p.${c}`).join(', ')} from json_populate_record(null::${t}, $1::json) p`;
        const cond = this.filters.map(([c, v]) => { params.push(v); return `${t}.${ident(c)} = $${params.length}`; });
        sql += ` where ${cond.join(' and ')}${this.returning ? ` returning ${t}.id` : ''}`;
      } else {
        params.push(JSON.stringify(this.rows));
        sql = `insert into ${t} (${cols.join(', ')}) select ${cols.join(', ')} from json_populate_recordset(null::${t}, $1::json)`;
        if (this.op === 'upsert') {
          const target = this.conflict.split(',').map(ident).join(', ');
          sql += this.ignore ? ` on conflict (${target}) do nothing` : ` on conflict (${target}) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}`;
        }
        if (this.returning) sql += ' returning id';
      }
      try {
        const res = await as(db, who, (tx) => tx.query<Row>(sql, params));
        if (this.op !== 'select') return { data: this.returning ? res.rows : null, error: null };
        const data = res.rows[0].data as Row[];
        return { data: this.single ? data[0] ?? null : data, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    }
    then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
      return this.run().then(ok, bad);
    }
  }

  const session = { user: { id: authId(who) } };
  const channel = { on() { return channel; }, subscribe() { return channel; }, unsubscribe() {} };
  return {
    from: (t: string) => new Query(t),
    async rpc(fn: string, args: Row = {}) {
      const keys = Object.keys(args);
      const values = keys.map((k) => (typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
      try {
        const res = await as(db, who, (tx) => tx.query(`select * from public.${ident(fn)}(${keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')})`, values));
        return { data: res.rows, error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    },
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null }),
      signInWithOtp: async () => ({ error: null }),
    },
    channel: () => channel,
    removeChannel: () => {},
    storage: { from: () => ({ upload: async () => ({ error: null }), createSignedUrl: async () => ({ data: { signedUrl: 'https://signed.example/x' }, error: null }) }) },
  };
}
