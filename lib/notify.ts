import { EventT } from './types';
import { isMoment } from './utils';

export const REMINDERS = [
  { key: '24h', ms: 24 * 36e5, label: '24 hours to go' },
  { key: '2h', ms: 2 * 36e5, label: '2 hours to go' },
  { key: '30m', ms: 30 * 6e4, label: 'Report in 30 minutes' },
];

export function remindersFor(ev: EventT) {
  const rep = new Date(ev.reporting_time).getTime();
  return REMINDERS.map((r) => ({ ...r, label: r.key === '30m' && isMoment(ev) ? '30 minutes to go' : r.label, at: rep - r.ms, eventId: ev.id, id: `${ev.id}:${r.key}` }));
}

export async function ensurePermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') return await Notification.requestPermission();
  return Notification.permission;
}

export async function showNotif(title: string, body: string, tag?: string) {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, { body, tag, icon: '/icon-192.png', badge: '/icon-192.png' }); return true; }
    new Notification(title, { body, tag, icon: '/icon-192.png' });
    return true;
  } catch { return false; }
}

const FIRED = 'contingentos.fired.v1';
const MUTED = 'contingentos.muted.v1';
const read = (k: string): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
export const firedMap = () => read(FIRED);
export const markFired = (id: string) => { const m = read(FIRED); m[id] = true; try { localStorage.setItem(FIRED, JSON.stringify(m)); } catch { /* ignore */ } };
export const mutedMap = () => read(MUTED);
export const toggleMuted = (eventId: string) => { const m = read(MUTED); m[eventId] = !m[eventId]; try { localStorage.setItem(MUTED, JSON.stringify(m)); } catch { /* ignore */ } return m[eventId]; };
