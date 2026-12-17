'use client';
import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { cx, initials } from '@/lib/utils';

export function Card({ className, glow, children, ...rest }: React.HTMLAttributes<HTMLDivElement> & { glow?: 'violet' | 'pink' | 'cyan' | 'lime' }) {
  const g = glow === 'pink' ? '' : glow === 'cyan' ? '' : glow === 'lime' ? '' : glow ? '' : '';
  return <div className={cx('glass rounded-3xl', g, className)} {...rest}>{children}</div>;
}

type BtnVariant = 'primary' | 'cool' | 'lime' | 'ghost' | 'soft' | 'danger';
export function Btn({ variant = 'primary', size = 'md', icon, className, children, ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; icon?: React.ReactNode }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-[#ff6a00] text-black hover:bg-[#ff8a1f]',
    cool: 'bg-white text-black hover:bg-neutral-200',
    lime: 'bg-[#ff6a00] text-black hover:bg-[#ff8a1f]',
    ghost: 'border border-white/20 text-white hover:border-[#ff6a00] hover:text-[#ff6a00]',
    soft: 'bg-[#1a1a1a] text-white hover:bg-[#242424]',
    danger: 'bg-[#ff3b00] text-black hover:brightness-110',
  };
  const s = size === 'sm' ? 'px-3 py-1.5 text-xs rounded gap-1.5 uppercase tracking-wide' : size === 'lg' ? 'px-6 py-3.5 text-base rounded gap-2 uppercase tracking-wide' : 'px-4 py-2.5 text-sm rounded gap-2 uppercase tracking-wide';
  return (
    <button {...rest} className={cx('tap inline-flex items-center justify-center whitespace-nowrap font-bold disabled:opacity-40 disabled:pointer-events-none', v[variant], s, className)}>
      {icon}{children}
    </button>
  );
}

export function Chip({ color = '#ff6a00', children, className, solid }: { color?: string; children: React.ReactNode; className?: string; solid?: boolean }) {
  return (
    <span
      className={cx('inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap', className)}
      style={solid ? { background: color, color: '#000000' } : { background: 'transparent', color, boxShadow: `inset 0 0 0 1px ${color}88` }}
    >
      {children}
    </span>
  );
}

export function Avatar({ name, hue = 260, size = 40, ring }: { name: string; hue?: number; size?: number; ring?: string }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{
        width: size, height: size, fontSize: size * 0.38,
        background: '#1c1c1c', border: `1px solid ${ring ?? '#3a3a3a'}`, color: ring ?? '#fff',
      }}
    >
      {initials(name)}
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center md:items-center md:p-6 animate-fadeIn" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={cx('glass-strong relative flex max-h-[92dvh] w-full flex-col rounded-t-lg md:rounded-lg animate-slideUp ', wide ? 'md:max-w-3xl' : 'md:max-w-lg')}>
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
          <h3 className="font-display text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="tap grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-6 pt-2">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wider text-white/50">{label}</span>
      {React.isValidElement(children) ? React.cloneElement(children as React.ReactElement<{ id?: string }>, { id }) : children}
      {hint && <span className="block text-[11px] text-white/40">{hint}</span>}
    </label>
  );
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx('input', p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx('input', p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx('input min-h-[96px] resize-y', p.className)} />;

export function Pills<T extends string>({ items, value, onChange, className }: { items: { id: T; label: React.ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('scroll-x', className)}>
      {items.map((it) => (
        <button key={it.id} onClick={() => onChange(it.id)}
          className={cx('tap shrink-0 rounded-sm px-4 py-2 text-xs font-bold uppercase tracking-wider transition', value === it.id ? 'bg-[#ff6a00] text-black' : 'border border-white/15 text-white/60 hover:border-[#ff6a00] hover:text-white')}>
          {it.label}{it.count !== undefined && <span className="ml-1.5 opacity-70">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition', on ? 'bg-[#ff6a00]' : 'bg-white/20')}>
      <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

export function Ring({ value, size = 84, stroke = 9, from = '#ff6a00', to = '#ff6a00', children }: { value: number; size?: number; stroke?: number; from?: string; to?: string; children?: React.ReactNode }) {
  const id = useId().replace(/:/g, '');
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={from} /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.08)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${id})`} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * v) / 100} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)', }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children ?? <span className="tnum text-lg font-bold">{Math.round(v)}%</span>}</div>
    </div>
  );
}

export function Stat({ label, value, sub, color = '#ff6a00', icon }: { label: string; value: React.ReactNode; sub?: React.ReactNode; color?: string; icon?: React.ReactNode }) {
  return (
    <Card className="relative overflow-hidden p-4">
      <div className="relative flex items-start justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45">{label}</div>
          <div className="mt-1 tnum text-3xl font-bold">{value}</div>
          {sub && <div className="mt-0.5 text-xs text-white/50">{sub}</div>}
        </div>
        {icon && <div className="grid h-10 w-10 place-items-center rounded" style={{ border: `1px solid ${color}66`, color }}>{icon}</div>}
      </div>
    </Card>
  );
}

export function Empty({ icon, title, hint, action }: { icon: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-white/20 px-6 py-12 text-center">
      <div className="grid h-14 w-14 place-items-center rounded bg-white/[.07] text-white/60">{icon}</div>
      <div className="font-display text-lg font-semibold">{title}</div>
      {hint && <p className="max-w-xs text-sm text-white/45">{hint}</p>}
      {action}
    </div>
  );
}

export function Header({ title, sub, right, grad = true }: { title: string; sub?: React.ReactNode; right?: React.ReactNode; grad?: boolean }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className={cx('text-[30px] font-extrabold uppercase leading-none tracking-tight md:text-5xl', grad && 'text-[#ff6a00]')}>{title}</h1>
        {sub && <p className="mt-2 text-sm text-white/50">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
