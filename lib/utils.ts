export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

export const initials = (n: string) =>
  n.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('');

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtDateLong = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtDT = (iso: string) => `${fmtDate(iso)} · ${fmtTime(iso)}`;
export const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const toLocalInput = (iso?: string | null) => {
  const d = iso ? new Date(iso) : new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function countdown(targetIso: string, now = Date.now()) {
  let ms = new Date(targetIso).getTime() - now;
  const past = ms < 0;
  ms = Math.abs(ms);
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  const s = Math.floor((ms % 6e4) / 1e3);
  return { past, d, h, m, s, ms };
}
export function relTime(iso: string, now = Date.now()) {
  const c = countdown(iso, now);
  const txt = c.d > 0 ? `${c.d}d ${c.h}h` : c.h > 0 ? `${c.h}h ${c.m}m` : `${c.m}m`;
  return c.past ? `${txt} ago` : `in ${txt}`;
}

export function haversine(a: [number, number], b: [number, number]) {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const fmtDist = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : km < 100 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);

export function download(name: string, text: string, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function toCSV(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
}
/** Comma- or tab-separated text, honouring "quoted, fields" and "" escapes. Blank lines are skipped. */
export function parseCSV(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ''; };
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === ',' || c === '\t') endCell();
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  endRow();
  return rows;
}

const ics = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
export function toICS(items: { id: string; title: string; start: string; end: string; where: string; desc: string }[]) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ContingentOS//EN'];
  items.forEach((e) => {
    lines.push('BEGIN:VEVENT', `UID:${e.id}@contingentos`, `DTSTAMP:${ics(new Date().toISOString())}`,
      `DTSTART:${ics(e.start)}`, `DTEND:${ics(e.end)}`, `SUMMARY:${icsText(e.title)}`, `LOCATION:${icsText(e.where)}`,
      `DESCRIPTION:${icsText(e.desc)}`, 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export async function sha256(data: string | ArrayBuffer) {
  const buf = await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** FileReader rather than file.arrayBuffer(), which older mobile browsers lack. */
export const readBytes = (file: Blob) => new Promise<ArrayBuffer>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result as ArrayBuffer); r.onerror = () => rej(r.error);
  r.readAsArrayBuffer(file);
});

/** Club notices are for that club; staff see everything. Same rule as the ann_read policy. */
export const visibleAnnouncements = <T extends { club_id: string | null; created_at: string }>(list: T[], me: { role: string; club_id: string | null }) =>
  list.filter((a) => !a.club_id || a.club_id === me.club_id || me.role !== 'participant').sort((a, b) => b.created_at.localeCompare(a.created_at));

/** A deadline or release: a moment rather than something with a duration. */
export const isMoment = (e: { start_time: string; end_time: string }) => e.start_time === e.end_time;

/** Whether a roll call is one this member is expected at. */
export const sessionApplies = (s: { scope: 'all' | 'club'; club_id: string | null }, p: { club_id: string | null }) =>
  s.scope === 'all' || s.club_id === p.club_id;

export const randCode = (n = 6) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};
export const mapsDir = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export const IITS = [
  'IIT Bombay', 'IIT Delhi', 'IIT Madras', 'IIT Kanpur', 'IIT Kharagpur', 'IIT Roorkee', 'IIT Guwahati', 'IIT Hyderabad',
  'IIT BHU Varanasi', 'IIT (ISM) Dhanbad', 'IIT Indore', 'IIT Mandi', 'IIT Gandhinagar', 'IIT Jodhpur', 'IIT Patna',
  'IIT Ropar', 'IIT Bhubaneswar', 'IIT Tirupati', 'IIT Palakkad', 'IIT Jammu', 'IIT Bhilai', 'IIT Goa',
];
