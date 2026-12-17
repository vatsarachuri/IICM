'use client';
import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { ScanLine } from 'lucide-react';
import { useStore } from '@/lib/store';
import { Btn, Modal } from './ui';

/** Pull the attendance code out of either a full URL (…/?checkin=ABC123) or a bare code. */
export function parseCode(text: string): string | null {
  try { const u = new URL(text); const c = u.searchParams.get('checkin'); if (c) return c.toUpperCase(); } catch { /* not a URL */ }
  const t = text.trim().toUpperCase();
  return /^[A-Z0-9]{4,8}$/.test(t) ? t : null;
}

function Scanner({ onCode }: { onCode: (c: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null; let raf = 0; let done = false;
    const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        const v = video.current!; v.srcObject = stream; v.setAttribute('playsinline', 'true'); await v.play();
        const tick = () => {
          if (done) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA) {
            const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
            canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h);
            const res = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            const code = res ? parseCode(res.data) : null;
            if (code) { done = true; onCode(code); return; }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch { setErr('Camera blocked. Allow camera access for this app, or type the code instead.'); }
    })();
    return () => { done = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);
  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden border border-white/20 bg-black">
        <video ref={video} muted playsInline className="h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-8 border-2 border-[#ff6a00]" />
      </div>
      {err ? <p className="text-sm text-[#ff3b00]">{err}</p> : <p className="text-center text-xs text-white/50">Point the camera at the QR shown by your POC.</p>}
    </div>
  );
}

export default function ScanButton({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const { checkIn, toast } = useStore();
  const [open, setOpen] = useState(false);
  const handle = React.useCallback(async (code: string) => {
    setOpen(false);
    const e = await checkIn(code);
    if (e) toast(e, 'err'); else toast('Checked in — attendance marked');
  }, [checkIn, toast]);
  return (
    <>
      <Btn className={className} size={size} variant="cool" icon={<ScanLine size={16} />} onClick={() => setOpen(true)}>Scan QR</Btn>
      <Modal open={open} onClose={() => setOpen(false)} title="Scan attendance QR">{open && <Scanner onCode={handle} />}</Modal>
    </>
  );
}
