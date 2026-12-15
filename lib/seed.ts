import { DB, emptyDB, Profile, Perm, EventT, Club, TravelLeg, Ticket, Attendance, AttStatus } from './types';

/**
 * DEMO DATA. All names, dates, train numbers and venues are ILLUSTRATIVE placeholders —
 * replace with the real IICM 9.0 schedule/roster (People → Import roster, Schedule → Add event).
 */
const at = (day: number, h: number, m = 0, month = 11) => new Date(2026, month, day, h, m).toISOString();

let seedState = 20261213;
const rnd = () => ((seedState = (seedState * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const FIRST = ['Aarav', 'Vihaan', 'Aditya', 'Arjun', 'Rohan', 'Karthik', 'Ishaan', 'Nikhil', 'Rahul', 'Siddharth', 'Varun', 'Harsh', 'Manav', 'Tanmay', 'Kabir', 'Yash', 'Dev', 'Pranav', 'Ayaan', 'Om', 'Ananya', 'Diya', 'Meera', 'Isha', 'Kavya', 'Riya', 'Sneha', 'Priya', 'Neha', 'Aditi', 'Tanvi', 'Shruti', 'Pooja', 'Nisha', 'Sana', 'Aisha', 'Mahi', 'Trisha', 'Navya', 'Ira'];
const LAST = ['Sharma', 'Verma', 'Patil', 'Naik', 'Hegde', 'Kulkarni', 'Reddy', 'Iyer', 'Nair', 'Gupta', 'Singh', 'Mishra', 'Joshi', 'Desai', 'Shetty', 'Rao', 'Menon', 'Bhat', 'Kamath', 'Pai', 'Chopra', 'Mehta', 'Jain', 'Agarwal', 'Das', 'Banerjee', 'Pillai', 'Gowda', 'Yadav', 'Thakur'];

export const CLUB_DEFS: { name: string; color: string; count: number; focus: string }[] = [
  { name: 'Udghosh', color: '#ff6a00', count: 47, focus: 'Dance & Stage' },
  { name: 'Quiz', color: '#ffffff', count: 18, focus: 'Quizzing' },
  { name: 'Sapphire', color: '#ff8a1f', count: 26, focus: 'Fashion & Styling' },
  { name: 'PAF', color: '#ffa040', count: 22, focus: 'Performing Arts' },
  { name: 'Aesthetica', color: '#cfcfcf', count: 17, focus: 'Fine Arts' },
  { name: 'Eunoia', color: '#e55a00', count: 18, focus: 'Literary' },
  { name: 'Rhapsody', color: '#ffb870', count: 17, focus: 'Music' },
];

export function buildSeed(): { db: DB; hostId: string } {
  seedState = 20261213;
  const db = emptyDB();
  const code = (n: number) => `ITD-${String(n).padStart(4, '0')}`;

  // ---------- clubs + people ----------
  const clubs: Club[] = CLUB_DEFS.map((c, i) => ({ id: `club-${i + 1}`, name: c.name, color: c.color, coordinator_id: null }));
  db.clubs = clubs;
  let n = 0;
  const used = new Set<string>();
  clubs.forEach((club, ci) => {
    for (let i = 0; i < CLUB_DEFS[ci].count; i++) {
      n++;
      let name = '';
      do { name = `${pick(FIRST)} ${pick(LAST)}`; } while (used.has(name));
      used.add(name);
      const p: Profile = {
        id: `u-${n}`, auth_id: null, name, email: `${name.toLowerCase().replace(/\s+/g, '.')}${n}@demo.local`,
        phone: `+91 9${String(100000000 + Math.floor(rnd() * 899999999))}`,
        role: 'participant', club_id: club.id, perms: [], bus: `Bus ${(n % 4) + 1}`, claimed: true,
        avatar_hue: Math.floor(rnd() * 360),
      };
      db.profiles.push(p);
      db.invites.push({ id: `inv-${n}`, profile_id: p.id, code: code(n) });
    }
    const first = db.profiles.find((p) => p.club_id === club.id)!;
    first.role = 'club_coordinator';
    first.perms = ['attendance'];
    club.coordinator_id = first.id;
  });

  // host + POCs
  const host = db.profiles[0];
  host.name = 'Skanz';
  host.email = 'host@demo.local';
  host.role = 'host';
  host.perms = ['attendance', 'travel', 'contentions', 'announce', 'meeting_points', 'events', 'people'];
  host.club_id = clubs[0].id;
  clubs[0].coordinator_id = host.id;
  const pocDefs: { idx: number; perms: Perm[] }[] = [
    { idx: 50, perms: ['travel', 'announce'] },       // travel POC
    { idx: 70, perms: ['contentions'] },              // security POC
    { idx: 90, perms: ['attendance', 'meeting_points'] }, // attendance POC
    { idx: 110, perms: ['events', 'announce'] },      // events POC
  ];
  pocDefs.forEach(({ idx, perms }) => { const p = db.profiles[idx]; p.role = 'poc'; p.perms = perms; });
  const hostId = host.id;

  // ---------- events ----------
  const ev = (id: string, title: string, category: string, club: number | null, day: number, h: number, m: number, mins: number, venue: string, coord: string, ins: string): EventT => ({
    id, title, category, club_id: club === null ? null : clubs[club].id,
    start_time: at(day, h, m), end_time: at(day, h, m + mins), reporting_time: at(day, h, m - 30),
    venue, city: 'Mandi', coordinator: coord, instructions: ins,
  });
  db.events = [
    ev('e1', 'Contingent Registration & Briefing', 'General', null, 23, 16, 0, 60, 'Admin Block, IIT Mandi', 'Skanz', 'Carry institute ID + printed ticket. Collect contingent kit.'),
    ev('e2', 'Opening Ceremony', 'Ceremony', null, 24, 18, 0, 90, 'Main Auditorium', 'Host Desk', 'Contingent blazers mandatory. Assemble at Gate 2 by 17:15.'),
    ev('e3', 'Group Dance · Prelims', 'Dance', 0, 25, 10, 0, 75, 'Open Air Theatre', 'Udghosh Lead', 'Costume check at green room 45 min prior.'),
    ev('e4', 'General Quiz · Finals', 'Quiz', 1, 25, 11, 30, 120, 'LT-1', 'Quiz Lead', 'No electronic devices. Teams of 3.'),
    ev('e5', 'Western Vocals · Solo', 'Music', 6, 25, 14, 0, 90, 'Music Room', 'Rhapsody Lead', 'Bring backing track on USB and phone.'),
    ev('e6', 'Fashion Showcase', 'Fashion', 2, 25, 17, 30, 90, 'Main Auditorium', 'Sapphire Lead', 'Makeup 3h before. Report to green room.'),
    ev('e7', 'Nukkad Natak', 'Theatre', 3, 26, 9, 30, 60, 'Central Lawn', 'PAF Lead', 'Props must be pre-approved by the judges desk.'),
    ev('e8', 'On-spot Painting', 'Fine Arts', 4, 26, 11, 0, 180, 'Design Studio', 'Aesthetica Lead', 'Materials provided; bring personal brushes.'),
    ev('e9', 'Parliamentary Debate', 'Literary', 5, 26, 14, 30, 120, 'LT-2', 'Eunoia Lead', 'Formal attire. Prep room opens 45 min before.'),
    ev('e10', 'Band Battle', 'Music', 6, 26, 19, 0, 120, 'Open Air Theatre', 'Rhapsody Lead', 'Soundcheck slot 16:00. Instruments via backline.'),
    ev('e11', 'Group Dance · Finals', 'Dance', 0, 27, 18, 0, 120, 'Open Air Theatre', 'Udghosh Lead', 'Finalists only. Costume change room B.'),
    ev('e12', 'Closing Ceremony & Results', 'Ceremony', null, 28, 18, 30, 90, 'Main Auditorium', 'Host Desk', 'Entire contingent attends. Group photo at 17:45.'),
  ];
  // participants per event
  const byClub = (ci: number) => db.profiles.filter((p) => p.club_id === clubs[ci].id);
  let epId = 0;
  const add = (eid: string, uid: string) => db.event_participants.push({ id: `ep-${++epId}`, event_id: eid, user_id: uid });
  db.events.forEach((e) => {
    if (!e.club_id) { db.profiles.forEach((p) => add(e.id, p.id)); return; }
    const ci = clubs.findIndex((c) => c.id === e.club_id);
    const pool = byClub(ci);
    const k = Math.min(pool.length, e.category === 'Dance' ? 24 : e.category === 'Quiz' ? 6 : e.category === 'Fashion' ? 14 : 8 + Math.floor(rnd() * 6));
    pool.slice(0, k).forEach((p) => add(e.id, p.id));
  });
  // host & coordinators also take part in a few
  add('e3', hostId);

  // ---------- travel ----------
  const legs: TravelLeg[] = [
    { id: 'L1', label: 'Dharwad → Hubballi', mode: 'bus', number: 'Institute Coach', origin: 'IIT Dharwad', destination: 'Hubballi Junction', departure: at(20, 16, 30), arrival: at(20, 17, 30), group_name: null, status: 'scheduled' },
    { id: 'L2', label: 'Hubballi → New Delhi', mode: 'train', number: 'Train TBD', origin: 'Hubballi Junction', destination: 'New Delhi (NDLS)', departure: at(20, 20, 30), arrival: at(22, 6, 0), group_name: null, status: 'scheduled' },
    ...[1, 2, 3, 4].map((b): TravelLeg => ({ id: `LB${b}`, label: `Delhi → Mandi · Bus ${b}`, mode: 'bus', number: `Bus ${b}`, origin: 'Kashmere Gate ISBT', destination: 'IIT Mandi', departure: at(22, 20, 0 + b * 10), arrival: at(23, 6, 30), group_name: `Bus ${b}`, status: 'scheduled' })),
    ...[1, 2, 3, 4].map((b): TravelLeg => ({ id: `LR${b}`, label: `Mandi → Delhi · Bus ${b}`, mode: 'bus', number: `Bus ${b}`, origin: 'IIT Mandi', destination: 'Kashmere Gate ISBT', departure: at(29, 8, b * 10), arrival: at(29, 20, 0), group_name: `Bus ${b}`, status: 'scheduled' })),
    { id: 'L3', label: 'New Delhi → Hubballi', mode: 'train', number: 'Train TBD', origin: 'New Delhi (NDLS)', destination: 'Hubballi Junction', departure: at(30, 11, 0), arrival: at(31, 20, 0), group_name: null, status: 'scheduled' },
  ];
  db.travel_legs = legs;
  let tId = 0;
  const pnr = () => String(Math.floor(1000000000 + rnd() * 8999999999));
  db.profiles.forEach((p, i) => {
    const mk = (leg: string, coach: string, seat: string): Ticket => ({ id: `t-${++tId}`, user_id: p.id, leg_id: leg, pnr: pnr(), coach, seat, file_path: null });
    const busN = p.bus!.split(' ')[1];
    db.tickets.push(mk('L2', `S${(i % 9) + 1}`, String(1 + (i % 72))));
    db.tickets.push(mk(`LB${busN}`, 'Bus', String(1 + (i % 45))));
    db.tickets.push(mk(`LR${busN}`, 'Bus', String(1 + (i % 45))));
    db.tickets.push(mk('L3', `S${(i % 9) + 1}`, String(1 + ((i * 3) % 72))));
  });

  // ---------- attendance history ----------
  const sessions = [
    { id: 's1', title: 'Dharwad departure roll call', created_at: at(12, 16, 0) },
    { id: 's2', title: 'Pre-trip briefing', created_at: at(11, 18, 0) },
  ];
  sessions.forEach((s) => {
    db.att_sessions.push({ id: s.id, title: s.title, event_id: null, scope: 'all', club_id: null, created_by: hostId, created_at: s.created_at, code: s.id === 's1' ? 'DHW26X' : 'BRF26Y', expires_at: null, open: false });
    db.profiles.forEach((p, i) => {
      const r = rnd();
      const status: AttStatus = r < 0.9 ? 'present' : r < 0.95 ? 'excused' : 'absent';
      const row: Attendance = { id: `a-${s.id}-${i}`, session_id: s.id, user_id: p.id, status, method: 'manual', marked_by: hostId, marked_at: s.created_at };
      db.attendance.push(row);
    });
  });

  db.att_sessions.unshift({ id: 's3', title: 'Mandi arrival roll call', event_id: null, scope: 'all', club_id: null, created_by: hostId, created_at: new Date().toISOString(), code: 'MND26Z', expires_at: null, open: true });

  // ---------- map ----------
  db.meeting_points = [
    { id: 'mp1', name: 'Delhi · Kashmere Gate ISBT, Gate 2', description: 'All four buses depart from here. Gather by the Himachal Roadways counter.', lat: 28.6677, lng: 77.2283, city: 'delhi', deadline: at(22, 19, 0), created_by: hostId, created_at: at(12, 9, 0) },
  ];
  const share: { city: string; lat: number; lng: number; n: number }[] = [
    { city: 'delhi', lat: 28.6428, lng: 77.2194, n: 14 },
    { city: 'gaya', lat: 24.7984, lng: 84.9992, n: 8 },
    { city: 'mandi', lat: 31.7088, lng: 76.9318, n: 12 },
    { city: 'kharagpur', lat: 22.3394, lng: 87.3207, n: 6 },
  ];
  let si = 1;
  share.forEach((s) => {
    for (let k = 0; k < s.n; k++) {
      const p = db.profiles[(si * 3) % db.profiles.length]; si += 2;
      if (db.locations.find((l) => l.id === p.id) || p.id === hostId) continue;
      db.locations.push({ id: p.id, lat: s.lat + (rnd() - 0.5) * 0.07, lng: s.lng + (rnd() - 0.5) * 0.07, updated_at: new Date().toISOString(), expires_at: new Date(Date.now() + 864e5 * 30).toISOString() });
    }
  });

  // ---------- notices & misc ----------
  db.announcements = [
    { id: 'an1', title: 'Welcome to ContingentOS ', body: 'Your personal schedule, tickets, live map and attendance all live here. Turn on notifications in Profile so you never miss a reporting time.', priority: 'normal', club_id: null, created_by: hostId, created_at: new Date(Date.now() - 36e5 * 5).toISOString() },
    { id: 'an2', title: 'Blazer + ID mandatory at Opening Ceremony', body: 'Assemble at Gate 2 by 17:15 on 24 Dec. Late entries will not be allowed into the first rows.', priority: 'urgent', club_id: null, created_by: hostId, created_at: new Date(Date.now() - 36e5 * 2).toISOString() },
  ];
  db.lost_found = [
    { id: 'lf1', kind: 'found', title: 'Black power bank (10000 mAh)', description: 'Found near LT-1 charging point.', location: 'LT-1', photo_path: null, reported_by: db.profiles[12].id, created_at: new Date(Date.now() - 36e5 * 20).toISOString(), resolved: false },
  ];
  db.contentions = [
    {
      id: 'c1', submitted_by: db.profiles[30].id, target_iit: 'IIT Bombay', event_name: 'General Quiz · Finals',
      description: 'Illustrative sample: team was seen using a phone during the written round. Photo evidence attached by the participant.',
      occurred_at: new Date(Date.now() - 5 * 36e5).toISOString(), location: 'LT-1', witness: 'Quiz club members', status: 'under_review', review_note: 'Collecting the invigilator statement.',
      evidence: [], history: [{ at: new Date(Date.now() - 3 * 36e5).toISOString(), by: db.profiles[70].id, status: 'under_review', note: 'Picked up by security POC.' }],
      integrity_hash: 'demo', created_at: new Date(Date.now() - 4 * 36e5).toISOString(),
    },
  ];
  db.audit_logs = [
    { id: 'au1', actor_id: hostId, action: 'roster.import', detail: `Imported ${db.profiles.length} members`, created_at: at(10, 20, 0) },
  ];
  return { db, hostId };
}
