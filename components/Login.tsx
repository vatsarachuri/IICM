'use client';
import React, { useMemo, useState } from 'react';
import { ArrowRight, Crown, KeyRound, Mail, MapPin, Shield, Sparkles, Ticket, UserRound, Users } from 'lucide-react';
import { useStore } from '@/lib/store';
import { Avatar, Btn, Card, Input } from './ui';

export default function Login() {
  const { stage, cloud, db, demoLogin, loginWithInvite, sendMagicLink, claimInvite, signOut } = useStore();
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [useEmail, setUseEmail] = useState(false);

  const quick = useMemo(() => {
    const host = db.profiles.find((p) => p.role === 'host');
    const poc = db.profiles.find((p) => p.role === 'poc' && p.perms.includes('travel'));
    const coord = db.profiles.find((p) => p.role === 'club_coordinator' && p.id !== host?.id);
    const part = db.profiles.find((p) => p.role === 'participant');
    return [
      { p: host, label: 'Host', icon: <Crown size={14} />, color: '#ffa040' },
      { p: poc, label: 'Travel POC', icon: <Shield size={14} />, color: '#ff8a1f' },
      { p: coord, label: 'Club Coordinator', icon: <Users size={14} />, color: '#ff6a00' },
      { p: part, label: 'Participant', icon: <UserRound size={14} />, color: '#ff6a00' },
    ].filter((x) => x.p);
  }, [db.profiles]);

  const submitCode = async () => {
    setBusy(true); setErr(null);
    const e = cloud ? await claimInvite(code) : await loginWithInvite(code);
    setBusy(false);
    if (e) setErr(e);
  };
  const submitEmail = async () => {
    setBusy(true); setErr(null);
    const e = await sendMagicLink(email.trim());
    setBusy(false);
    if (e) setErr(e); else setSent(true);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 animate-slideUp">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full glass px-3 py-1.5 text-xs font-semibold text-white/70">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-pulseRing rounded-full bg-neon-lime" /><span className="relative inline-flex h-2 w-2 rounded-full bg-neon-lime" /></span>
          IIT Dharwad · Inter-IIT Contingent
        </div>
        <div className="mb-3 flex items-center gap-3">
          <img src="/logo.jpg" alt="IICM 9.0" className="h-14 w-14 rounded-2xl object-cover ring-1 ring-white/15" />
          <h1 className="font-display text-4xl font-bold leading-[1.02] tracking-tight sm:text-5xl">
            IICM-<span className="text-[#ff6a00]">DHARWAD</span>
          </h1>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 text-xs text-white/60">
          {[[<Sparkles key="a" size={13} />, 'Personal schedule'], [<MapPin key="b" size={13} />, 'Live map'], [<Ticket key="c" size={13} />, 'Tickets']].map(([i, t], k) => (
            <span key={k} className="inline-flex items-center gap-1.5 rounded-full bg-white/[.07] px-3 py-1.5">{i}{t}</span>
          ))}
        </div>
      </div>

      <Card className="animate-slideUp p-5" glow="violet" style={{ animationDelay: '.08s' }}>
        {stage === 'loading' && <div className="py-8 text-center text-white/50">Loading…</div>}

        {stage === 'unreachable' && (
          <div className="space-y-3 py-4 text-center">
            <p className="text-sm text-white/60">Can&apos;t reach the server, and there is no saved data on this device yet.</p>
            <Btn className="w-full" onClick={() => window.location.reload()}>Try again</Btn>
          </div>
        )}

        {cloud && stage === 'signed_out' && useEmail && (
          <div className="space-y-3">
            <div className="font-display text-lg font-semibold">Sign in</div>
            {sent ? (
              <p className="rounded-2xl bg-neon-lime/10 p-4 text-sm text-neon-lime">Magic link sent to <b>{email}</b>. Open it on this device, then enter your invite code.</p>
            ) : (
              <>
                <Input type="email" placeholder="you@iitdh.ac.in" value={email} onChange={(e) => setEmail(e.target.value)} />
                <Btn className="w-full" disabled={busy || !email.includes('@')} onClick={submitEmail} icon={<Mail size={16} />}>Email me a login link</Btn>
              </>
            )}
            <button onClick={() => setUseEmail(false)} className="text-xs text-white/40 underline">Use invite code only</button>
          </div>
        )}

        {((cloud && (stage === 'need_invite' || (stage === 'signed_out' && !useEmail))) || !cloud) && stage !== 'loading' && (
          <div className="space-y-3">
            <div className="font-display text-lg font-semibold">{cloud ? 'Enter your invite code' : 'Join with invite code'}</div>
            <div className="flex gap-2">
              <Input placeholder="IITDH-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && submitCode()} className="font-mono tracking-widest" />
              <Btn onClick={submitCode} disabled={busy || code.length < 3} icon={<ArrowRight size={18} />} aria-label="Continue" />
            </div>
            {err && <p className="text-sm text-neon-red">{err}</p>}
            {cloud && stage === 'signed_out' && <button onClick={() => setUseEmail(true)} className="text-xs text-white/40 underline">Sign in with email instead</button>}
            {cloud && stage === 'need_invite' && <button onClick={signOut} className="text-xs text-white/40 underline">Start over</button>}
          </div>
        )}
      </Card>
    </main>
  );
}
