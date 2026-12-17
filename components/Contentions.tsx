'use client';
import React, { useMemo, useState } from 'react';
import { BadgeCheck, Download, FileUp, Fingerprint, Gavel, Lock, Plus, ShieldCheck, X } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cx, fmtDT, readBytes, relTime, sha256, toLocalInput, uid, IITS } from '@/lib/utils';
import type { Contention, ContentionStatus, Profile, StoredFile } from '@/lib/types';
import { Avatar, Btn, Card, Chip, Empty, Field, Header, Input, Modal, Pills, Select, Textarea } from './ui';
import { FileButton } from './Tickets';

const ST: Record<ContentionStatus, { l: string; c: string }> = {
  submitted: { l: 'Submitted', c: '#8a8a8a' }, under_review: { l: 'Under review', c: '#ffa040' }, verified: { l: 'Verified', c: '#ff8a1f' },
  escalated: { l: 'Escalated', c: '#ff6a00' }, rejected: { l: 'Rejected', c: '#ff3b00' }, closed: { l: 'Closed', c: '#ff8a1f' },
};
const FLOW: ContentionStatus[] = ['submitted', 'under_review', 'verified', 'escalated', 'closed'];

export default function Contentions() {
  const { me: meMaybe, db, can } = useStore();
  const me = meMaybe as Profile;
  const reviewer = can('contentions');
  const [filter, setFilter] = useState<'all' | ContentionStatus>('all');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<string | null>(null);

  const mine = useMemo(() => db.contentions.filter((c) => reviewer || c.submitted_by === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at)), [db.contentions, reviewer, me.id]);
  const list = mine.filter((c) => filter === 'all' || c.status === filter);
  const selected = db.contentions.find((c) => c.id === sel) || null;

  const exportPdf = () => {
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) return;
    const rows = mine.map((c, i) => {
      const by = db.profiles.find((p) => p.id === c.submitted_by)?.name ?? 'Unknown';
      return `<tr><td>${i + 1}</td><td>${c.target_iit}</td><td>${c.event_name}</td><td>${ST[c.status].l}</td><td>${by}</td><td>${c.description}</td><td>${fmtDT(c.created_at)}</td></tr>`;
    }).join('');
    w.document.write(`<html><head><title>Contentions Summary</title><style>body{font-family:sans-serif;padding:24px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #ccc;padding:8px;text-align:left;font-size:12px}th{background:#f4f4f4}</style></head><body><h2>ContingentOS — Contentions Summary (${mine.length})</h2><table><thead><tr><th>#</th><th>Target IIT</th><th>Event</th><th>Status</th><th>Submitted By</th><th>Description</th><th>Date</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <div>
      <Header title="Contentions" sub={reviewer ? 'Review evidence-backed reports against other contingents' : 'File evidence-backed reports. Only you and reviewers can see them.'}
        right={<div className="flex gap-2">{reviewer && mine.length > 0 && <Btn variant="ghost" onClick={exportPdf} icon={<Download size={16} />}>Export PDF</Btn>}<Btn onClick={() => setOpen(true)} icon={<Plus size={16} />}>File</Btn></div>} />

      <Card className="mb-4 flex items-start gap-3 p-4 text-sm text-white/60">
        <Lock size={18} className="mt-0.5 shrink-0 text-neon-cyan" />
        <p>Submissions are sealed with a tamper-evident fingerprint. Original text and evidence can&apos;t be edited — reviewers add notes to the history instead. Valid proof (photo / video / document) is mandatory.</p>
      </Card>

      {reviewer && (
        <div className="scroll-x mb-4"><Pills value={filter} onChange={setFilter} items={[{ id: 'all', label: 'All', count: mine.length }, ...(Object.keys(ST) as ContentionStatus[]).map((k) => ({ id: k, label: ST[k].l, count: mine.filter((c) => c.status === k).length }))]} /></div>
      )}

      {list.length === 0 ? <Empty icon={<Gavel size={26} />} title="No contentions" hint="Witnessed something unfair? File it with proof and the security POC will review." action={<Btn onClick={() => setOpen(true)}>File a contention</Btn>} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((c) => {
            const by = db.profiles.find((p) => p.id === c.submitted_by);
            return (
              <button key={c.id} onClick={() => setSel(c.id)} className="tap lift glass rounded-3xl p-4 text-left">
                <div className="mb-2 flex items-center justify-between gap-2"><Chip color={ST[c.status].c}>{ST[c.status].l}</Chip><span className="text-[11px] text-white/35">{relTime(c.created_at)}</span></div>
                <div className="font-display text-lg font-semibold">vs {c.target_iit}</div>
                <div className="text-sm text-white/60">{c.event_name}</div>
                <p className="mt-2 line-clamp-2 text-sm text-white/45">{c.description}</p>
                <div className="mt-3 flex items-center gap-2 text-xs text-white/40">{by && <><Avatar name={by.name} hue={by.avatar_hue} size={22} />{by.name} ·</>}<FileUp size={12} />{c.evidence.length} file{c.evidence.length === 1 ? '' : 's'}</div>
              </button>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="File a contention"><NewContention onDone={() => setOpen(false)} /></Modal>
      <Modal open={!!selected} onClose={() => setSel(null)} title={selected ? `vs ${selected.target_iit}` : ''} wide>{selected && <Detail c={selected} reviewer={reviewer} />}</Modal>
    </div>
  );
}

function NewContention({ onDone }: { onDone: () => void }) {
  const { me: meMaybe, db, upsert, uploadFile, log, toast } = useStore();
  const me = meMaybe as Profile;
  const [f, setF] = useState({ target: IITS[0], event: '', desc: '', when: toLocalInput(), where: '', witness: '' });
  const [files, setFiles] = useState<File[]>([]);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const valid = f.event.trim().length > 0 && f.desc.trim().length > 5 && f.when && ok;

  const submit = async () => {
    setBusy(true);
    try {
      const evidence: StoredFile[] = [];
      for (const file of files) evidence.push({ ...(await uploadFile('evidence', me.id, file)), sha256: await sha256(await readBytes(file)) });
      const created = new Date().toISOString();
      const sealed = {
        submitted_by: me.id, target_iit: f.target, event_name: f.event.trim(), description: f.desc.trim(), occurred_at: new Date(f.when).toISOString(),
        location: f.where, witness: f.witness, created_at: created,
      };
      // hashed exactly as stored, including each file's content, so a reviewer can recompute it
      const hash = await sha256(JSON.stringify([...Object.values(sealed), evidence.map((e) => [e.name, e.sha256])]));
      const c: Contention = {
        ...sealed, id: uid(), status: 'submitted', review_note: '', evidence, history: [{ at: created, by: me.id, status: 'submitted', note: 'Filed by participant' }], integrity_hash: hash,
      };
      upsert('contentions', c); log('contention.submit', `vs ${f.target} · ${f.event}`);
      toast('Contention sealed & sent for review'); onDone();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Against"><Select value={f.target} onChange={set('target')}>{IITS.filter((n) => n !== 'IIT Dharwad').map((n) => <option key={n}>{n}</option>)}</Select></Field>
        <Field label="Event"><Input list="ev-list" value={f.event} onChange={set('event')} placeholder="Event name" /><datalist id="ev-list">{db.events.map((e) => <option key={e.id} value={e.title} />)}</datalist></Field>
      </div>
      <Field label="What happened?" hint="Be factual. Include names/numbers/timing."><Textarea value={f.desc} onChange={set('desc')} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="When"><Input type="datetime-local" value={f.when} onChange={set('when')} /></Field><Field label="Where"><Input value={f.where} onChange={set('where')} /></Field></div>
      <Field label="Witnesses (optional)"><Input value={f.witness} onChange={set('witness')} placeholder="Names / contact" /></Field>
      <Field label="Evidence (photos, videos, docs) — required">
        <input type="file" multiple accept="image/*,video/*,application/pdf" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="input file:mr-3 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1 file:text-white" />
      </Field>
      {files.length > 0 && <div className="flex flex-wrap gap-1.5">{files.map((x) => <Chip key={x.name} color="#ff8a1f"><FileUp size={10} />{x.name.slice(0, 22)}</Chip>)}</div>}
      <label className="flex items-start gap-2 text-sm text-white/65"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 accent-fuchsia-500" /> I confirm this report is accurate and the evidence is original.</label>
      <Btn className="w-full" size="lg" disabled={!valid || busy} onClick={submit} icon={<ShieldCheck size={18} />}>{busy ? 'Sealing…' : 'Seal & submit'}</Btn>
    </div>
  );
}

function Detail({ c, reviewer }: { c: Contention; reviewer: boolean }) {
  const { me: meMaybe, db, upsert, log, toast } = useStore();
  const me = meMaybe as Profile;
  const by = db.profiles.find((p) => p.id === c.submitted_by);
  const [note, setNote] = useState('');
  const idx = FLOW.indexOf(c.status);

  const setStatus = (status: ContentionStatus) => {
    const h = { at: new Date().toISOString(), by: me.id, status, note };
    upsert('contentions', { ...c, status, review_note: note || c.review_note, history: [...c.history, h] });
    log('contention.review', `vs ${c.target_iit} → ${status}${note ? ` · ${note}` : ''}`);
    toast(`Marked ${ST[status].l}`); setNote('');
  };

  return (
    <div className="space-y-4">
      <div className="scroll-x items-center">
        {FLOW.map((s, i) => (
          <React.Fragment key={s}>
            <div className={cx('flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', i <= idx && c.status !== 'rejected' ? 'text-ink-950' : 'bg-white/[.07] text-white/40')} style={i <= idx && c.status !== 'rejected' ? { background: ST[s].c } : undefined}>{i < idx && <BadgeCheck size={13} />}{ST[s].l}</div>
            {i < FLOW.length - 1 && <span className="h-px w-4 shrink-0 bg-white/20" />}
          </React.Fragment>
        ))}
        {c.status === 'rejected' && <Chip color="#ff3b00" solid><X size={11} />Rejected</Chip>}
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        {[['Event', c.event_name], ['Happened', fmtDT(c.occurred_at)], ['Location', c.location || '—'], ['Witnesses', c.witness || '—']].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/[.06] p-3"><div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">{k}</div><div className="font-semibold">{v}</div></div>))}
      </div>
      <div className="rounded-2xl bg-white/[.06] p-4 text-sm leading-relaxed text-white/80">{c.description}</div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">Evidence ({c.evidence.length})</div>
        <div className="space-y-2">{c.evidence.length === 0 && <p className="text-sm text-white/40">No files in this demo record.</p>}
          {c.evidence.map((f) => <div key={f.path.slice(0, 40) + f.name} className="flex items-center justify-between gap-2 rounded-2xl bg-white/[.06] p-2.5 pl-4"><span className="truncate text-sm">{f.name}</span><FileButton bucket="evidence" path={f.path} /></div>)}</div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-neon-cyan/30 bg-neon-cyan/10 p-3 text-xs text-neon-cyan"><Fingerprint size={16} /><span className="truncate font-mono">SHA-256 · {c.integrity_hash.slice(0, 32)}…</span></div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">History</div>
        <div className="space-y-2 border-l border-white/15 pl-4">
          {c.history.map((h, i) => { const p = db.profiles.find((x) => x.id === h.by); return (
            <div key={i} className="relative"><span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: ST[h.status].c }} />
              <div className="text-sm"><b>{ST[h.status].l}</b> <span className="text-white/45">· {p?.name} · {fmtDT(h.at)}</span></div>{h.note && <div className="text-xs text-white/55">{h.note}</div>}</div>); })}
        </div>
      </div>

      {reviewer && (
        <div className="space-y-3 rounded-2xl bg-white/[.04] p-3">
          <div className="text-sm font-semibold">Reviewer actions {by && <span className="font-normal text-white/40">· filed by {by.name}</span>}</div>
          <Textarea className="!min-h-[64px]" placeholder="Add a note (kept in history)…" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" variant="soft" onClick={() => setStatus('under_review')}>Start review</Btn>
            <Btn size="sm" variant="cool" onClick={() => setStatus('verified')}>Verify</Btn>
            <Btn size="sm" variant="lime" onClick={() => setStatus('escalated')}>Escalate to organisers</Btn>
            <Btn size="sm" variant="ghost" onClick={() => setStatus('closed')}>Close</Btn>
            <Btn size="sm" variant="danger" onClick={() => setStatus('rejected')}>Reject</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
