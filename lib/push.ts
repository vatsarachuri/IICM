import { supabase } from './supabase';

const b64ToUint8 = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const isIOSBrowserTab = () =>
  typeof navigator !== 'undefined' && /iphone|ipad/i.test(navigator.userAgent) && !(navigator as unknown as { standalone?: boolean }).standalone;

/** Ask permission, subscribe this device to Web Push and store the subscription for the signed-in profile. Returns an error string or null. */
export async function enablePush(profileId: string): Promise<string | null> {
  if (!supabase) return 'Push needs the cloud backend (Supabase keys).';
  if (!pushSupported()) return isIOSBrowserTab() ? 'On iPhone: Share → Add to Home Screen, then open the app from the Home Screen.' : 'This browser does not support push notifications.';
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return 'Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY.';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'Notifications were blocked. Enable them in your phone/browser settings for this app.';
  const reg = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) }));
  const j = sub.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert(
    { user_id: profileId, endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth },
    { onConflict: 'endpoint' }
  );
  return error ? error.message : null;
}

export async function pushEnabled(): Promise<boolean> {
  if (!pushSupported() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(await reg?.pushManager.getSubscription());
}
