import { DB, emptyDB, Profile, Perm, EventT, Club, TravelLeg, Ticket, Attendance, AttStatus } from './types';
import { ROSTER } from './roster';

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
  const BUS_MAP: Record<string, string> = {
    // Bus 1 (41)
    'is24bm004@iitdh.ac.in': 'Bus 1', '220010047@iitdh.ac.in': 'Bus 1', 'me26bt016@iitdh.ac.in': 'Bus 1', 'is26bsc01@iitdh.ac.in': 'Bus 1',
    'me26bt021@iitdh.ac.in': 'Bus 1', 'cs24bt032@iitdh.ac.in': 'Bus 1', 'is26bsb05@iitdh.ac.in': 'Bus 1', 'is25bm038@iitdh.ac.in': 'Bus 1',
    'me26mt019@iitdh.ac.in': 'Bus 1', 'ch24bt021@iitdh.ac.in': 'Bus 1', 'ma25dpp01@iitdh.ac.in': 'Bus 1', 'ce24bt023@iitdh.ac.in': 'Bus 1',
    'ep26bt026@iitdh.ac.in': 'Bus 1', 'ee25bt011@iitdh.ac.in': 'Bus 1', 'cs25bt039@iitdh.ac.in': 'Bus 1', 'ep26bt015@iitdh.ac.in': 'Bus 1',
    'is24bm002@iitdh.ac.in': 'Bus 1', 'me25bt014@iitdh.ac.in': 'Bus 1', 'cs23bt050@iitdh.ac.in': 'Bus 1', 'ep24bt016@iitdh.ac.in': 'Bus 1',
    'ch24bt023@iitdh.ac.in': 'Bus 1', 'me26bt002@iitdh.ac.in': 'Bus 1', 'cs24bt031@iitdh.ac.in': 'Bus 1', 'mc24bt019@iitdh.ac.in': 'Bus 1',
    'ce26bt023@iitdh.ac.in': 'Bus 1', 'mc25bt028@iitdh.ac.in': 'Bus 1', 'ch26bt003@iitdh.ac.in': 'Bus 1', 'mc26bt027@iitdh.ac.in': 'Bus 1',
    'is24bm031@iitdh.ac.in': 'Bus 1', 'ec25bt023@iitdh.ac.in': 'Bus 1', 'mc24bt007@iitdh.ac.in': 'Bus 1', 'ee23bt015@iitdh.ac.in': 'Bus 1',
    'me23bt032@iitdh.ac.in': 'Bus 1', 'ep26bt023@iitdh.ac.in': 'Bus 1', 'mc24bt008@iitdh.ac.in': 'Bus 1', 'me25bt056@iitdh.ac.in': 'Bus 1',
    'is26bsc07@iitdh.ac.in': 'Bus 1', 'is24bm018@iitdh.ac.in': 'Bus 1', 'mc25bt009@iitdh.ac.in': 'Bus 1', 'me24bt033@iitdh.ac.in': 'Bus 1',
    'ee24bt012@gmail.com': 'Bus 1',
    // Bus 2 (41)
    'is23bm007@iitdh.ac.in': 'Bus 2', 'ee23bt050@iitdh.ac.in': 'Bus 2', 'me23bt007@iitdh.ac.in': 'Bus 2', 'is23bm032@iitdh.ac.in': 'Bus 2',
    'me23bt013@iitdh.ac.in': 'Bus 2', 'me24bt001@iitdh.ac.in': 'Bus 2', 'me25bt026@iitdh.ac.in': 'Bus 2', 'cs23bt028@iitdh.ac.in': 'Bus 2',
    'mc24bt005@iitdh.ac.in': 'Bus 2', 'ch24bt007@iitdh.ac.in': 'Bus 2', 'ee25bt006@iitdh.ac.in': 'Bus 2', 'cs24bt012@iitdh.ac.in': 'Bus 2',
    'ch25bt023@iitdh.ac.in': 'Bus 2', 'ec24bt011@iitdh.ac.in': 'Bus 2', 'ch24bt004@iitdh.ac.in': 'Bus 2', 'is24bm020@iitdh.ac.in': 'Bus 2',
    'cs25bt030@iitdh.ac.in': 'Bus 2', 'ch25bt005@iitdh.ac.in': 'Bus 2', 'me26bt017@iitdh.ac.in': 'Bus 2', 'ee24msp04@iitdh.ac.in': 'Bus 2',
    'ep26bt009@iitdh.ac.in': 'Bus 2', 'mc26bt013@iitdh.ac.in': 'Bus 2', 'ee23bt031@iitdh.ac.in': 'Bus 2', 'ch23bt011@iitdh.ac.in': 'Bus 2',
    'cs25bt045@iitdh.ac.in': 'Bus 2', 'cs23bt074@iitdh.ac.in': 'Bus 2', 'cs24bt008@iitdh.ac.in': 'Bus 2', 'ch24bt018@iitdh.ac.in': 'Bus 2',
    'me24bt002@iitdh.ac.in': 'Bus 2', 'cs24bt009@iitdh.ac.in': 'Bus 2', 'ee26bt003@iitdh.ac.in': 'Bus 2', 'ee23bt034@iitdh.ac.in': 'Bus 2',
    'cs25bt058@iitdh.ac.in': 'Bus 2', 'me24bt005@iitdh.ac.in': 'Bus 2', 'cs26bt021@iitdh.ac.in': 'Bus 2', 'is24bm005@iitdh.ac.in': 'Bus 2',
    'mc24bt025@iitdh.ac.in': 'Bus 2', 'me23bt025@iitdh.ac.in': 'Bus 2', 'cs23bt026@iitdh.ac.in': 'Bus 2', 'ee23bt010@iitdh.ac.in': 'Bus 2',
    'cs23bt012@iitdh.ac.in': 'Bus 2',
    // Bus 3 (41)
    'cs24bt027@iitdh.ac.in': 'Bus 3', 'is25bm034@iitdh.ac.in': 'Bus 3', 'ch25bt016@iitdh.ac.in': 'Bus 3', 'ch26bt007@iitdh.ac.in': 'Bus 3',
    'ec25bt016@iitdh.ac.in': 'Bus 3', 'is25bm036@iitdh.ac.in': 'Bus 3', 'mc25bt020@iitdh.ac.in': 'Bus 3', 'cs25bt031@iitdh.ac.in': 'Bus 3',
    'is26bsb08@iitdh.ac.in': 'Bus 3', 'ce26bt019@iitdh.ac.in': 'Bus 3', 'ch25bt022@iitdh.ac.in': 'Bus 3', 'cs25bt036@iitdh.ac.in': 'Bus 3',
    'ce25bt001@iitdh.ac.in': 'Bus 3', 'cs25bt020@iitdh.ac.in': 'Bus 3', 'ch25bt012@iitdh.ac.in': 'Bus 3', 'me25bt064@iitdh.ac.in': 'Bus 3',
    'ce25bt026@iitdh.ac.in': 'Bus 3', 'me26bt029@iitdh.ac.in': 'Bus 3', 'ep25bt020@iitdh.ac.in': 'Bus 3', 'ec26bt021@iitdh.ac.in': 'Bus 3',
    'is26bsc09@iitdh.ac.in': 'Bus 3', 'ce25bt018@iitdh.ac.in': 'Bus 3', 'ch25bt025@iitdh.ac.in': 'Bus 3', 'cs24bt015@iitdh.ac.in': 'Bus 3',
    'ch25bt020@iitdh.ac.in': 'Bus 3', 'ce25bt002@iitdh.ac.in': 'Bus 3', 'ch26bt008@iitdh.ac.in': 'Bus 3', 'ch24bt012@iitdh.ac.in': 'Bus 3',
    'me24bt046@iitdh.ac.in': 'Bus 3', 'is23bm019@iitdh.ac.in': 'Bus 3', 'mc24bt023@iitdh.ac.in': 'Bus 3', 'cs25bt011@iitdh.ac.in': 'Bus 3',
    'ep25bt029@iitdh.ac.in': 'Bus 3', 'mc24bt030@iitdh.ac.in': 'Bus 3', 'ch25bt008@iitdh.ac.in': 'Bus 3', 'ch25bt010@iitdh.ac.in': 'Bus 3',
    'mc25bt012@iitdh.ac.in': 'Bus 3', 'ep24bt020@iitdh.ac.in': 'Bus 3', 'cs24bt035@iitdh.ac.in': 'Bus 3', 'ee25bt013@iitdh.ac.in': 'Bus 3',
    'is24bm007@iitdh.ac.in': 'Bus 3',
    // Bus 4 (41)
    'ee24bt002@iitdh.ac.in': 'Bus 4', 'me24bt020@iitdh.ac.in': 'Bus 4', 'me24bt027@iitdh.ac.in': 'Bus 4', 'mc24bt017@iitdh.ac.in': 'Bus 4',
    'ee26bt005@iitdh.ac.in': 'Bus 4', 'cs25bt043@iitdh.ac.in': 'Bus 4', 'ce25bt022@iitdh.ac.in': 'Bus 4', 'me24bt029@iitdh.ac.in': 'Bus 4',
    'ee25bt024@iitdh.ac.in': 'Bus 4', 'is26bsp12@iitdh.ac.in': 'Bus 4', 'is26bsp13@iitdh.ac.in': 'Bus 4', 'ec24bt020@iitdh.ac.in': 'Bus 4',
    'ep24bt013@iitdh.ac.in': 'Bus 4', 'ch23bt007@iitdh.ac.in': 'Bus 4', 'ch25bt018@iitdh.ac.in': 'Bus 4', 'is23bm022@iitdh.ac.in': 'Bus 4',
    'cs26bt016@iitdh.ac.in': 'Bus 4', 'cs24bt002@iitdh.ac.in': 'Bus 4', 'me24bt019@iitdh.ac.in': 'Bus 4', 'mc24bt012@iitdh.ac.in': 'Bus 4',
    'ec24bt042@iitdh.ac.in': 'Bus 4', 'me25bt043@iitdh.ac.in': 'Bus 4', 'is24bm003@iitdh.ac.in': 'Bus 4', 'ep24bt002@iitdh.ac.in': 'Bus 4',
    'is25bm037@iitdh.ac.in': 'Bus 4', 'ep24bt021@iitdh.ac.in': 'Bus 4', 'me25bt018@iitdh.ac.in': 'Bus 4', 'ee24bt027@iitdh.ac.in': 'Bus 4',
    'me25bt013@iitdh.ac.in': 'Bus 4', 'is25bm022@iitdh.ac.in': 'Bus 4', 'ec24bt010@iitdh.ac.in': 'Bus 4', 'is25bm019@iitdh.ac.in': 'Bus 4',
    'ep25bt024@iitdh.ac.in': 'Bus 4', 'cs23bt055@iitdh.ac.in': 'Bus 4', 'me26bt019@iitdh.ac.in': 'Bus 4', 'is23bm027@iitdh.ac.in': 'Bus 4',
    'is25bm017@iitdh.ac.in': 'Bus 4', 'ep25bt023@iitdh.ac.in': 'Bus 4', 'ep25bt002@iitdh.ac.in': 'Bus 4', 'ch24bt001@iitdh.ac.in': 'Bus 4',
    'ep23bt009@iitdh.ac.in': 'Bus 4',
  };
  ROSTER.forEach((r, idx) => {
    const n = idx + 1;
    const club = clubs[idx % clubs.length];
    const perms: Perm[] =
      r.role === 'host'
        ? ['attendance', 'travel', 'contentions', 'announce', 'meeting_points', 'events', 'people']
        : r.role === 'poc'
          ? (r.email === 'mc24bt025@iitdh.ac.in' ? ['travel'] : ['attendance', 'events', 'announce', 'meeting_points'])
          : [];
    const p: Profile = {
      id: `u-${n}`, auth_id: null, name: r.name, email: r.email,
      phone: `+91 9${String(100000000 + Math.floor(rnd() * 899999999))}`,
      role: r.role, club_id: club.id, perms, bus: BUS_MAP[r.email.toLowerCase()] ?? `Bus ${(n % 4) + 1}`, claimed: true,
      avatar_hue: Math.floor(rnd() * 360),
    };
    db.profiles.push(p);
    db.invites.push({ id: `inv-${n}`, profile_id: p.id, code: r.code });
    if (r.role === 'host') club.coordinator_id = p.id;
  });
  const host = db.profiles.find((p) => p.role === 'host')!;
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
  const NON_PARTICIPANT = '220010047@iitdh.ac.in';
  const add = (eid: string, uid: string) => db.event_participants.push({ id: `ep-${++epId}`, event_id: eid, user_id: uid });
  db.events.forEach((e) => {
    if (!e.club_id) { db.profiles.filter((p) => p.email?.toLowerCase() !== NON_PARTICIPANT).forEach((p) => add(e.id, p.id)); return; }
    const ci = clubs.findIndex((c) => c.id === e.club_id);
    const pool = byClub(ci).filter((p) => p.email?.toLowerCase() !== NON_PARTICIPANT);
    const k = Math.min(pool.length, e.category === 'Dance' ? 24 : e.category === 'Quiz' ? 6 : e.category === 'Fashion' ? 14 : 8 + Math.floor(rnd() * 6));
    pool.slice(0, k).forEach((p) => add(e.id, p.id));
  });
  // host & coordinators also take part in a few
  add('e3', hostId);

  // ---------- travel ----------
  const legs: TravelLeg[] = [
    { id: 'L1', label: 'Dharwad → Hubballi', mode: 'bus', number: 'Institute Coach', origin: 'IIT Dharwad', destination: 'Hubballi Junction', departure: at(20, 16, 30), arrival: at(20, 17, 30), group_name: null, status: 'scheduled' },
    { id: 'L2', label: 'Hubballi → Hazrat Nizamuddin', mode: 'train', number: '12649 / SAMPARK KRANTI', origin: 'SSS HUBBALLI JN (UBL)', destination: 'HAZRAT NIZAMUDDIN JN (NZM)', departure: at(21, 20, 25), arrival: at(23, 8, 10), group_name: null, status: 'scheduled' },
    { id: 'L_KGP_HWH', label: 'Kharagpur → Howrah', mode: 'train', number: 'Not confirmed yet', origin: 'Kharagpur Jn (KGP)', destination: 'Howrah Jn (HWH)', departure: at(21, 18, 0), arrival: at(21, 20, 30), group_name: 'Kharagpur Contingent', status: 'scheduled' },
    { id: 'L_HWH_GAYA', label: 'Howrah → Gaya', mode: 'train', number: '12321 / MUMBAI MAIL', origin: 'HOWRAH (HWH)', destination: 'GAYA JN. (GAYA)', departure: at(21, 23, 40), arrival: at(22, 6, 45), group_name: 'Kharagpur Contingent', status: 'scheduled' },
    { id: 'L_GAYA_DEL', label: 'Gaya → New Delhi', mode: 'train', number: 'Gaya → New Delhi', origin: 'GAYA JN. (GAYA)', destination: 'NEW DELHI (NDLS)', departure: at(22, 14, 0), arrival: at(23, 4, 10), group_name: 'Kharagpur Contingent', status: 'scheduled' },
    ...[1, 2, 3, 4].map((b): TravelLeg => ({ id: `LB${b}`, label: `Delhi → Mandi · Bus ${b}`, mode: 'bus', number: `Bus ${b}`, origin: 'Kashmere Gate ISBT', destination: 'IIT Mandi', departure: at(22, 20, 0 + b * 10), arrival: at(23, 6, 30), group_name: `Bus ${b}`, status: 'scheduled' })),
    { id: 'L3', label: 'Hazrat Nizamuddin → Hubballi', mode: 'train', number: 'NZM → UBL', origin: 'HAZRAT NIZAMUDDIN JN (NZM)', destination: 'SSS HUBBALLI JN (UBL)', departure: at(31, 8, 20), arrival: new Date(2027, 0, 1, 20, 35).toISOString(), group_name: null, status: 'scheduled' },
  ];
  db.travel_legs = legs;
  let tId = 0;
  const pnr = () => String(Math.floor(1000000000 + rnd() * 8999999999));
  const DANCE_TICKETS: Record<string, { pnr: string; coach: string; seat: string }> = {
    'is24bm002@iitdh.ac.in': { pnr: '4659594198', coach: 'CNF', seat: 'Chart Pending' },
    'cs23bt050@iitdh.ac.in': { pnr: '4659594198', coach: 'CNF', seat: 'Chart Pending' },
    'ch24bt023@iitdh.ac.in': { pnr: '4659594198', coach: 'CNF', seat: 'Chart Pending' },
    'mc25bt028@iitdh.ac.in': { pnr: '4659594198', coach: 'CNF', seat: 'Chart Pending' },
    'is24bm018@iitdh.ac.in': { pnr: '4659594198', coach: 'CNF', seat: 'Chart Pending' },
    'mc24bt019@iitdh.ac.in': { pnr: '4659594198', coach: 'CNF', seat: 'Chart Pending' },
    'cs24bt031@iitdh.ac.in': { pnr: '4446865091', coach: 'A2', seat: '43 / LOWER' },
    'ep26bt015@iitdh.ac.in': { pnr: '4446865091', coach: 'A2', seat: '44 / UPPER' },
    'ep26bt023@iitdh.ac.in': { pnr: '4446865091', coach: 'A2', seat: '45 / LOWER' },
    'is26bsc07@iitdh.ac.in': { pnr: '4446865091', coach: 'A2', seat: '46 / UPPER' },
    'me25bt056@iitdh.ac.in': { pnr: '4446865091', coach: 'A2', seat: '47 / SIDE LOWER' },
    'me25bt014@iitdh.ac.in': { pnr: '4246867692', coach: 'CNF', seat: 'Chart Pending' },
    'ep24bt016@iitdh.ac.in': { pnr: '4246867692', coach: 'CNF', seat: 'Chart Pending' },
    'ce26bt023@iitdh.ac.in': { pnr: '4246867692', coach: 'CNF', seat: 'Chart Pending' },
    'ec25bt023@iitdh.ac.in': { pnr: '4246867692', coach: 'CNF', seat: 'Chart Pending' },
    'mc26bt027@iitdh.ac.in': { pnr: '4246867692', coach: 'CNF', seat: 'Chart Pending' },
    'ee23bt015@iitdh.ac.in': { pnr: '4246867692', coach: 'CNF', seat: 'Chart Pending' },
    'me24bt033@iitdh.ac.in': { pnr: '4953980366', coach: 'B1', seat: '24 / SIDE UPPER' },
    'ee24bt012@gmail.com':   { pnr: '4953980366', coach: 'B1', seat: '19 / UPPER' },
    'mc25bt009@iitdh.ac.in': { pnr: '4953980366', coach: 'B1', seat: '18 / MIDDLE' },
    'mc24bt007@iitdh.ac.in': { pnr: '4953980366', coach: 'B1', seat: '17 / LOWER' },
    // Aesthetica
    'mc24bt012@iitdh.ac.in': { pnr: '4954005453', coach: 'CNF', seat: 'Chart Pending' },
    'ec24bt042@iitdh.ac.in': { pnr: '4954005453', coach: 'CNF', seat: 'Chart Pending' },
    'is26bsp13@iitdh.ac.in': { pnr: '4346867631', coach: 'CNF', seat: 'Chart Pending' },
    'ec24bt020@iitdh.ac.in': { pnr: '4346867631', coach: 'CNF', seat: 'Chart Pending' },
    'ch25bt018@iitdh.ac.in': { pnr: '4346867631', coach: 'CNF', seat: 'Chart Pending' },
    'cs26bt016@iitdh.ac.in': { pnr: '4346867631', coach: 'CNF', seat: 'Chart Pending' },
    'cs24bt002@iitdh.ac.in': { pnr: '4346867631', coach: 'CNF', seat: 'Chart Pending' },
    'me24bt019@iitdh.ac.in': { pnr: '4346867631', coach: 'CNF', seat: 'Chart Pending' },
    'ee26bt005@iitdh.ac.in': { pnr: '4700681846', coach: 'RAC', seat: '4' },
    'cs25bt043@iitdh.ac.in': { pnr: '4700681846', coach: 'RAC', seat: '5' },
    'ce25bt022@iitdh.ac.in': { pnr: '4700681846', coach: 'RAC', seat: '6' },
    'me24bt029@iitdh.ac.in': { pnr: '4700681846', coach: 'RAC', seat: '7' },
    'ee25bt024@iitdh.ac.in': { pnr: '4700681846', coach: 'RAC', seat: '8' },
    'is26bsp12@iitdh.ac.in': { pnr: '4700681846', coach: 'RLWL/1', seat: 'Ticket: Vaibhav R Ghule (Tatkal needed)' },
    // Music
    'mc24bt017@iitdh.ac.in': { pnr: '4953980726', coach: 'B1', seat: '16 / SIDE UPPER' },
    'ce24bt023@iitdh.ac.in': { pnr: '4953980726', coach: 'B1', seat: '15 / SIDE LOWER' },
    'me24bt020@iitdh.ac.in': { pnr: '4953980726', coach: 'B1', seat: '11 / UPPER' },
    'ep26bt026@iitdh.ac.in': { pnr: '4953980726', coach: 'B1', seat: '13 / MIDDLE' },
    'me26bt016@iitdh.ac.in': { pnr: '4953980726', coach: 'B1', seat: '14 / UPPER' },
    'ee25bt011@iitdh.ac.in': { pnr: '4953980726', coach: 'B1', seat: '10 / MIDDLE' },
    'cs24bt032@iitdh.ac.in': { pnr: '4146843401', coach: 'B1', seat: '71 / SIDE LOWER' },
    'ee24bt002@iitdh.ac.in': { pnr: '4146843401', coach: 'B1', seat: '69 / MIDDLE' },
    'is26bsb05@iitdh.ac.in': { pnr: '4146843401', coach: 'B1', seat: '68 / LOWER' },
    'me26mt019@iitdh.ac.in': { pnr: '4146843401', coach: 'B1', seat: '70 / UPPER' },
    'ch24bt021@iitdh.ac.in': { pnr: '4146843401', coach: 'B1', seat: '72 / SIDE UPPER' },
    'me24bt027@iitdh.ac.in': { pnr: '4146843401', coach: 'B1', seat: '48 / SIDE UPPER' },
    'is26bsc01@iitdh.ac.in': { pnr: '4953980716', coach: 'B2', seat: '7 / SIDE LOWER' },
    'me26bt021@iitdh.ac.in': { pnr: '4953980716', coach: 'B2', seat: '8 / SIDE UPPER' },
    'cs25bt039@iitdh.ac.in': { pnr: '4953980716', coach: 'B2', seat: '6 / UPPER' },
    'ma25dpp01@iitdh.ac.in': { pnr: '4953980716', coach: 'B2', seat: '16 / SIDE UPPER' },
    'is25bm038@iitdh.ac.in': { pnr: '4954123997', coach: 'CNF', seat: 'Chart Pending' },
    // PAF
    'ep24bt021@iitdh.ac.in': { pnr: '4346841603', coach: 'B3', seat: '56 / SIDE UPPER' },
    'me25bt018@iitdh.ac.in': { pnr: '4346841603', coach: 'B3', seat: '50 / MIDDLE' },
    'ec24bt010@iitdh.ac.in': { pnr: '4346841603', coach: 'B3', seat: '51 / UPPER' },
    'cs23bt055@iitdh.ac.in': { pnr: '4346841603', coach: 'B3', seat: '40 / SIDE UPPER' },
    'is25bm037@iitdh.ac.in': { pnr: '4346841603', coach: 'B3', seat: '53 / MIDDLE' },
    'ep25bt024@iitdh.ac.in': { pnr: '4346841603', coach: 'B3', seat: '54 / UPPER' },
    'is25bm017@iitdh.ac.in': { pnr: '4800661838', coach: 'B2', seat: '1 / LOWER' },
    'is23bm027@iitdh.ac.in': { pnr: '4800661838', coach: 'B2', seat: '2 / MIDDLE' },
    'me25bt013@iitdh.ac.in': { pnr: '4800661838', coach: 'B2', seat: '4 / LOWER' },
    'ee24bt027@iitdh.ac.in': { pnr: '4800661838', coach: 'B2', seat: '5 / MIDDLE' },
    'me26bt019@iitdh.ac.in': { pnr: '4559187416', coach: 'CNF', seat: 'Chart Pending' },
    'is24bm003@iitdh.ac.in': { pnr: '4146841009', coach: 'B3', seat: '57 / LOWER' },
    'ep24bt002@iitdh.ac.in': { pnr: '4146841009', coach: 'B3', seat: '59 / UPPER' },
    'ep25bt023@iitdh.ac.in': { pnr: '4146841009', coach: 'B3', seat: '60 / LOWER' },
    'ep25bt002@iitdh.ac.in': { pnr: '4146841009', coach: 'B3', seat: '58 / MIDDLE' },
    'is25bm019@iitdh.ac.in': { pnr: '4146841009', coach: 'B3', seat: '61 / MIDDLE' },
    'me25bt043@iitdh.ac.in': { pnr: '4954668803', coach: 'RAC', seat: '15' },
    // Drama / Quiz / Contingent
    'ee23bt050@iitdh.ac.in': { pnr: '4559036723', coach: 'B2', seat: '24 / SIDE UPPER' },
    'me23bt007@iitdh.ac.in': { pnr: '4559036723', coach: 'B2', seat: '18 / MIDDLE' },
    'ee23bt031@iitdh.ac.in': { pnr: '4559036723', coach: 'B2', seat: '19 / UPPER' },
    'cs24bt009@iitdh.ac.in': { pnr: '4559036723', coach: 'B2', seat: '14 / UPPER' },
    'me24bt002@iitdh.ac.in': { pnr: '4559036723', coach: 'B2', seat: '22 / UPPER' },
    'ee23bt034@iitdh.ac.in': { pnr: '4559036723', coach: 'B2', seat: '21 / MIDDLE' },
    'ep24bt020@iitdh.ac.in': { pnr: '4346841140', coach: 'B3', seat: '42 / MIDDLE' },
    'is25bm034@iitdh.ac.in': { pnr: '4346841140', coach: 'B3', seat: '48 / SIDE UPPER' },
    'cs25bt031@iitdh.ac.in': { pnr: '4346841140', coach: 'B3', seat: '46 / UPPER' },
    'is25bm036@iitdh.ac.in': { pnr: '4346841140', coach: 'B3', seat: '45 / MIDDLE' },
    'mc25bt020@iitdh.ac.in': { pnr: '4346841140', coach: 'RAC', seat: '1' },
    'ec26bt021@iitdh.ac.in': { pnr: '4346841140', coach: 'RAC', seat: '2' },
    'ch25bt022@iitdh.ac.in': { pnr: '4446841011', coach: 'B3', seat: '16 / SIDE UPPER' },
    'ep25bt020@iitdh.ac.in': { pnr: '4446841011', coach: 'B3', seat: '14 / UPPER' },
    'ce25bt026@iitdh.ac.in': { pnr: '4446841011', coach: 'B3', seat: '15 / SIDE LOWER' },
    'ch25bt025@iitdh.ac.in': { pnr: '4446841011', coach: 'B3', seat: '13 / MIDDLE' },
    'ep25bt029@iitdh.ac.in': { pnr: '4446841011', coach: 'B3', seat: '12 / LOWER' },
    'ce25bt018@iitdh.ac.in': { pnr: '4446841011', coach: 'B3', seat: '32 / SIDE UPPER' },
    'ch25bt010@iitdh.ac.in': { pnr: '4346840267', coach: 'B3', seat: '20 / LOWER' },
    'mc24bt030@iitdh.ac.in': { pnr: '4346840267', coach: 'B3', seat: '21 / MIDDLE' },
    'mc24bt023@iitdh.ac.in': { pnr: '4346840267', coach: 'B3', seat: '19 / UPPER' },
    'cs24bt027@iitdh.ac.in': { pnr: '4346840267', coach: 'B3', seat: '23 / SIDE LOWER' },
    'ch25bt012@iitdh.ac.in': { pnr: '4346840267', coach: 'B3', seat: '24 / SIDE UPPER' },
    'ce25bt002@iitdh.ac.in': { pnr: '4346840267', coach: 'B3', seat: '22 / UPPER' },
    'ch25bt008@iitdh.ac.in': { pnr: '4559036179', coach: 'B2', seat: '15 / SIDE LOWER' },
    'cs25bt011@iitdh.ac.in': { pnr: '4559036179', coach: 'B2', seat: '9 / LOWER' },
    'ee25bt013@iitdh.ac.in': { pnr: '4559036179', coach: 'B2', seat: '10 / MIDDLE' },
    'mc25bt012@iitdh.ac.in': { pnr: '4559036179', coach: 'B2', seat: '12 / LOWER' },
    'is26bsc09@iitdh.ac.in': { pnr: '4559036179', coach: 'B2', seat: '13 / MIDDLE' },
    'is26bsb08@iitdh.ac.in': { pnr: '4559036179', coach: 'B2', seat: '11 / UPPER' },
    'me23bt025@iitdh.ac.in': { pnr: '4954050436', coach: 'CNF', seat: 'Ticket: AMOGH ADARSH PAI' },
    'me25bt026@iitdh.ac.in': { pnr: '4346844564', coach: 'B1', seat: '51 / UPPER' },
    'ch25bt023@iitdh.ac.in': { pnr: '4346844564', coach: 'B1', seat: '6 / UPPER' },
    'ee24msp04@iitdh.ac.in': { pnr: '4346844564', coach: 'B1', seat: '53 / MIDDLE' },
    'me26bt017@iitdh.ac.in': { pnr: '4346844564', coach: 'B1', seat: '50 / MIDDLE' },
    'is24bm020@iitdh.ac.in': { pnr: '4346844564', coach: 'B1', seat: '8 / SIDE UPPER' },
    'cs25bt030@iitdh.ac.in': { pnr: '4346844564', coach: 'RAC', seat: '1' },
    // Tatkal Pending (Hubli -> Delhi)
    'ce26bt019@iitdh.ac.in': { pnr: 'Tatkal Pending', coach: 'Not Booked', seat: 'Tatkal needed' },
    'is25bm022@iitdh.ac.in': { pnr: 'Tatkal Pending', coach: 'Not Booked', seat: 'Tatkal needed' },
    'ch24bt012@iitdh.ac.in': { pnr: 'Tatkal Pending', coach: 'Not Booked', seat: 'Tatkal needed' },
    'cs24bt015@iitdh.ac.in': { pnr: 'Tatkal Pending', coach: 'Not Booked', seat: 'Tatkal needed' },
    // Contingent Leader
    'is24bm004@iitdh.ac.in': { pnr: '4953980366', coach: 'B1', seat: '3 / UPPER' },
  };
  db.profiles.forEach((p, i) => {
    const mk = (leg: string, coach: string, seat: string, customPnr?: string, filePath: string | null = null): Ticket => ({ id: `t-${++tId}`, user_id: p.id, leg_id: leg, pnr: customPnr ?? pnr(), coach, seat, file_path: filePath });
    const busN = p.bus!.split(' ')[1];
    const dt = DANCE_TICKETS[p.email?.toLowerCase() ?? ''];
    const PNR_LINKS: Record<string, string> = {
      '4446865091': 'https://drive.google.com/file/d/1bQ3hy5m7yR4TF46oBMH2KEwOoRJ13BXj/view?usp=sharing',
      '4659594198': 'https://drive.google.com/file/d/1jIbwk7cTZioluzzWXoo52P21yplsFdAb/view?usp=sharing',
      '4246867692': 'https://drive.google.com/file/d/1VSJ7GxJNGViUqGEaFk46LMyITMBF1HxI/view?usp=sharing',
      '4953980366': 'https://drive.google.com/file/d/1Qtg5_JZ3rVNurd6NSmN1HU9v85-FaOLc/view?usp=sharing',
      '4954005453': 'https://drive.google.com/file/d/1sB6r-rkyMRWy2CGpOfj8xDdXMBiBJcID/view?usp=sharing',
      '4346867631': 'https://drive.google.com/file/d/10--_blabPD-DyU6ukJGn8Me0YlpqrxiH/view?usp=sharing',
      '4700681846': 'https://drive.google.com/file/d/15aWFGbEdzLMJTr4ttosA2m2fLPV0nLXp/view?usp=sharing',
      '4953980726': 'https://drive.google.com/file/d/1jQHNm7VC_a90i2iElQSv3_VOoY9Eq9wl/view?usp=sharing',
      '4146843401': 'https://drive.google.com/file/d/1q8idXAKa86lGAxobXYgK5rpXs2OVdTH7/view?usp=sharing',
      '4953980716': 'https://drive.google.com/file/d/1O2ip1rQ6q2UYQb1RKfJQlsvGS3zrUIkZ/view?usp=sharing',
      '4954123997': 'https://drive.google.com/file/d/1KQ6ZF8F4BEkG30ClpjmeFJIUEl3v1s9_/view?usp=sharing',
      '4346841603': 'https://drive.google.com/file/d/1Y49NY_g-dlZr8psXPQfdT1IUWp3LvdHR/view?usp=sharing',
      '4800661838': 'https://drive.google.com/file/d/1aaD6SjpzKqkHnl5SQdVoXeXBBtheqDhO/view?usp=sharing',
      '4559187416': 'https://drive.google.com/file/d/1XAKd-LmDiZG_cAIxCZs-HDrYY2Rff8KM/view?usp=sharing',
      '4146841009': 'https://drive.google.com/file/d/1e9JfObe-XBmbXvCmky4NVbYNR0MK6zbM/view?usp=sharing',
      '4954668803': 'https://drive.google.com/file/d/1frQR9Tb7_tFV49xbHtoq9VBs6mjOmIux/view?usp=sharing',
      '4559036723': 'https://drive.google.com/file/d/1zX65Jy-SBAJnWxkHbd3Jlv94qiUCpo68/view?usp=sharing',
      '4346841140': 'https://drive.google.com/file/d/18ovmEgauJiI1b9lSWrasna5wX-TwVJof/view?usp=sharing',
      '4446841011': 'https://drive.google.com/file/d/1nHxKaoWpIRrUIWSgQSburRmTp5fO-XRs/view?usp=sharing',
      '4346840267': 'https://drive.google.com/file/d/1GvViA7XeG2aANjdpEmb3UeYVWsCUbkxJ/view?usp=sharing',
      '4559036179': 'https://drive.google.com/file/d/1SosSwxNL95ao3lAWAT5YbFpO8HshfLkt/view?usp=sharing',
      '4954050436': 'https://drive.google.com/file/d/13i6m734oAeT-Cmz3zLr-0IkZet67NgbM/view?usp=sharing',
      '4346844564': 'https://drive.google.com/file/d/1fVXvv1nVdfGZigP-kVb58kMHWFuJd934/view?usp=sharing',
      '6840139550': 'https://drive.google.com/file/d/17Otr8P7doMqYU7V-ZfT-ITdM3QFg01zm/view?usp=sharing',
      '6951846133': 'https://drive.google.com/file/d/14sZ6ni7fmMXiSSo_DR-cbx4-vk8zX0Ba/view?usp=sharing',
      '6840149099': 'https://drive.google.com/file/d/182fJHadme9-dkNIDsbh45_CIeNomYURQ/view?usp=sharing',
      '7001265046': 'https://drive.google.com/file/d/1UfHPlYsTB2CRi7aMTI69cFAAhfCCwION/view?usp=sharing',
      '5001278636': 'https://drive.google.com/file/d/16rgKpinEdMrOBXa4rA7h3NUEg890Gbtp/view?usp=sharing',
      '3001282757': 'https://drive.google.com/file/d/1_LL1h3e2FbBNSupA5GFKNf-lD_5LWk2v/view?usp=sharing',
      '1001630647': 'https://drive.google.com/file/d/1dPr9NRqCtEEWQWWDja-IeHaC6Yik9LBL/view?usp=sharing',
      '1001638003': 'https://drive.google.com/file/d/1_wkfK8XxmcqqCO4cuwNdiRLlh6SUBwrk/view?usp=sharing',
      '3001628091': 'https://drive.google.com/file/d/1i6PZwHUGfInDhmiovhYenwhy_jip0Cyn/view?usp=sharing',
      '7001629777': 'https://drive.google.com/file/d/194-KImsK9f5T3oHC5pbpsQK0rShjCQ14/view?usp=sharing',
      '3001629540': 'https://drive.google.com/file/d/13zXF6rb9B-947ZtozFUpRHyR6r8j0eF0/view?usp=sharing',
      '3001632192': 'https://drive.google.com/file/d/15zwvKFSVPex8gNHO8T5-LuXuviaWSo49/view?usp=sharing',
      '5001636955': 'https://drive.google.com/file/d/1ZFXlvI-Wyr9kNoInBqVT7CDTnZYNy_rO/view?usp=sharing',
      '5001632882': 'https://drive.google.com/file/d/1ptuUQqYDqi7FZeUn7FyiK2-2CkMERRvJ/view?usp=sharing',
      '5001634178': 'https://drive.google.com/file/d/1lVRGwg0ZAc4TV0opmH4qpcWxuYRO11jj/view?usp=sharing',
      '7001638486': 'https://drive.google.com/file/d/1ka2c9Kc2xTQomtrQFPfoKW6XtXJl6E3p/view?usp=sharing',
      '5001674470': 'https://drive.google.com/file/d/1Tbul3TPG0XijadK7VAJYteb5N1-XX3-G/view?usp=sharing',
      '1001636325': 'https://drive.google.com/file/d/1YkvKG4yfxbNS2xk0-iZaUm1i98369aQm/view?usp=sharing',
    };
    const KGP_HWH_GAYA: Record<string, { pnr: string; coach: string; seat: string }> = {
      'ch23bt007@iitdh.ac.in': { pnr: '6840139550', coach: 'B1', seat: '68 / LOWER' },
      'ep24bt013@iitdh.ac.in': { pnr: '6840139550', coach: 'B1', seat: '69 / MIDDLE' },
      'me23bt032@iitdh.ac.in': { pnr: '6840139550', coach: 'B1', seat: '67 / UPPER' },
      'me26bt002@iitdh.ac.in': { pnr: '6840139550', coach: 'B1', seat: '71 / SIDE LOWER' },
      'ch25bt020@iitdh.ac.in': { pnr: '6951846133', coach: 'B1', seat: '59 / UPPER' },
      'ec25bt016@iitdh.ac.in': { pnr: '6951846133', coach: 'B1', seat: '61 / MIDDLE' },
      'cs25bt036@iitdh.ac.in': { pnr: '6951846133', coach: 'B1', seat: '62 / UPPER' },
      'is24bm007@iitdh.ac.in': { pnr: '6951846133', coach: 'B1', seat: '56 / SIDE UPPER' },
      'mc24bt025@iitdh.ac.in': { pnr: '6840149099', coach: 'B1', seat: '72 / SIDE UPPER' },
      'cs25bt020@iitdh.ac.in': { pnr: '6840149099', coach: 'B3', seat: '57 / LOWER' },
      'ch26bt003@iitdh.ac.in': { pnr: '6840149099', coach: 'B3', seat: '60 / LOWER' },
      'ep26bt009@iitdh.ac.in': { pnr: '6840149099', coach: 'B3', seat: '63 / SIDE LOWER' },
      'ec24bt011@iitdh.ac.in': { pnr: '6840149099', coach: 'B3', seat: '67 / UPPER' },
    };
    const KGP_GAYA_DEL: Record<string, { pnr: string; coach: string; seat: string }> = {
      'ch23bt007@iitdh.ac.in': { pnr: '7001265046', coach: 'B1', seat: '42 / MIDDLE' },
      'ep24bt013@iitdh.ac.in': { pnr: '7001265046', coach: 'B1', seat: '43 / UPPER' },
      'me26bt002@iitdh.ac.in': { pnr: '7001265046', coach: 'B1', seat: '45 / MIDDLE' },
      'me23bt032@iitdh.ac.in': { pnr: '7001265046', coach: 'B1', seat: '46 / UPPER' },
      'ch25bt020@iitdh.ac.in': { pnr: '5001278636', coach: 'B3', seat: '34 / MIDDLE' },
      'ec25bt016@iitdh.ac.in': { pnr: '5001278636', coach: 'B3', seat: '35 / UPPER' },
      'cs25bt036@iitdh.ac.in': { pnr: '5001278636', coach: 'B3', seat: '37 / MIDDLE' },
      'is24bm007@iitdh.ac.in': { pnr: '5001278636', coach: 'B3', seat: '39 / SIDE LOWER' },
      'mc24bt025@iitdh.ac.in': { pnr: '3001282757', coach: 'B3', seat: '2 / MIDDLE' },
      'cs25bt020@iitdh.ac.in': { pnr: '3001282757', coach: 'B3', seat: '3 / UPPER' },
      'ec24bt011@iitdh.ac.in': { pnr: '3001282757', coach: 'B3', seat: '4 / LOWER' },
      'ep26bt009@iitdh.ac.in': { pnr: '3001282757', coach: 'B3', seat: '5 / MIDDLE' },
      'ch26bt003@iitdh.ac.in': { pnr: '3001282757', coach: 'B3', seat: '6 / UPPER' },
    };
    const SELF_TRAVEL = new Set([
      NON_PARTICIPANT,
      'cs24bt008@iitdh.ac.in', 'ch26bt007@iitdh.ac.in', 'ch26bt008@iitdh.ac.in', 'me24bt046@iitdh.ac.in',
      'cs24bt035@iitdh.ac.in', 'is23bm032@iitdh.ac.in', 'is23bm007@iitdh.ac.in', 'me23bt013@iitdh.ac.in',
      'me25bt064@iitdh.ac.in', 'ce25bt001@iitdh.ac.in', 'me24bt001@iitdh.ac.in', 'cs23bt028@iitdh.ac.in',
      'mc24bt005@iitdh.ac.in', 'ch24bt007@iitdh.ac.in', 'ee25bt006@iitdh.ac.in', 'ch24bt004@iitdh.ac.in',
      'ch25bt005@iitdh.ac.in', 'ch23bt011@iitdh.ac.in', 'is24bm031@iitdh.ac.in', 'mc24bt008@iitdh.ac.in',
      'ch24bt001@iitdh.ac.in', 'ep23bt009@iitdh.ac.in', 'is23bm022@iitdh.ac.in', 'cs25bt045@iitdh.ac.in',
      'cs23bt074@iitdh.ac.in', 'ch24bt018@iitdh.ac.in', 'ee26bt003@iitdh.ac.in', 'cs25bt058@iitdh.ac.in',
      'me24bt005@iitdh.ac.in', 'cs26bt021@iitdh.ac.in', 'ee23bt010@iitdh.ac.in', 'cs23bt012@iitdh.ac.in',
      'is24bm005@iitdh.ac.in', 'cs23bt026@iitdh.ac.in',
      'ch25bt016@iitdh.ac.in', 'me26bt029@iitdh.ac.in', 'cs24bt015@iitdh.ac.in', 'ch24bt012@iitdh.ac.in',
      'is23bm019@iitdh.ac.in', 'ce26bt019@iitdh.ac.in', 'cs24bt012@iitdh.ac.in', 'mc26bt013@iitdh.ac.in',
      'is25bm022@iitdh.ac.in',
    ]);
    const emailKey = p.email?.toLowerCase() ?? '';
    const isSelfBooked = SELF_TRAVEL.has(emailKey);
    const kgp1 = KGP_HWH_GAYA[emailKey];
    const kgp2 = KGP_GAYA_DEL[emailKey];
    if (isSelfBooked) {
      db.tickets.push(mk('L2', 'Self-booked', 'Booked personally', 'Self-booked', null));
    } else if (kgp1 && kgp2) {
      db.tickets.push(mk('L_KGP_HWH', 'Not confirmed yet', 'Not confirmed yet', 'Pending', null));
      db.tickets.push(mk('L_HWH_GAYA', kgp1.coach, kgp1.seat, kgp1.pnr, PNR_LINKS[kgp1.pnr] ?? null));
      db.tickets.push(mk('L_GAYA_DEL', kgp2.coach, kgp2.seat, kgp2.pnr, PNR_LINKS[kgp2.pnr] ?? null));
    } else {
      db.tickets.push(dt ? mk('L2', dt.coach, dt.seat, dt.pnr, PNR_LINKS[dt.pnr] ?? null) : mk('L2', `S${(i % 9) + 1}`, String(1 + (i % 72))));
    }
    db.tickets.push(mk(`LB${busN}`, 'Bus', String(1 + (i % 45))));
    const RETURN_TICKETS: Record<string, { pnr: string; coach: string; seat: string }> = {
      'me25bt056@iitdh.ac.in': { pnr: '1001630647', coach: 'B2', seat: '33 / LOWER' },
      'ep26bt023@iitdh.ac.in': { pnr: '1001630647', coach: 'B2', seat: '34 / MIDDLE' },
      'me25bt014@iitdh.ac.in': { pnr: '1001630647', coach: 'B2', seat: '35 / UPPER' },
      'mc26bt027@iitdh.ac.in': { pnr: '1001630647', coach: 'B2', seat: '36 / LOWER' },
      'ec25bt023@iitdh.ac.in': { pnr: '1001630647', coach: 'B2', seat: '37 / MIDDLE' },
      'me23bt032@iitdh.ac.in': { pnr: '1001630647', coach: 'B2', seat: '38 / UPPER' },
      'mc25bt009@iitdh.ac.in': { pnr: '1001638003', coach: 'B2', seat: '21 / MIDDLE' },
      'is26bsc07@iitdh.ac.in': { pnr: '1001638003', coach: 'B2', seat: '24 / SIDE UPPER' },
      'ch25bt010@iitdh.ac.in': { pnr: '3001628091', coach: 'B2', seat: '11 / UPPER' },
      'is26bsc09@iitdh.ac.in': { pnr: '3001628091', coach: 'B2', seat: '10 / MIDDLE' },
      'ee25bt013@iitdh.ac.in': { pnr: '3001628091', coach: 'B2', seat: '13 / MIDDLE' },
      'ch25bt012@iitdh.ac.in': { pnr: '3001628091', coach: 'B2', seat: '12 / LOWER' },
      'ce25bt002@iitdh.ac.in': { pnr: '3001628091', coach: 'B2', seat: '9 / LOWER' },
      'cs25bt020@iitdh.ac.in': { pnr: '3001628091', coach: 'B2', seat: '14 / UPPER' },
      'ce25bt018@iitdh.ac.in': { pnr: '7001629777', coach: 'B2', seat: '19 / UPPER' },
      'ep24bt020@iitdh.ac.in': { pnr: '7001629777', coach: 'B2', seat: '23 / SIDE LOWER' },
      'me26bt029@iitdh.ac.in': { pnr: '7001629777', coach: 'B2', seat: '22 / UPPER' },
      'is26bsb08@iitdh.ac.in': { pnr: '3001629540', coach: 'B2', seat: '67 / UPPER' },
      'is25bm034@iitdh.ac.in': { pnr: '3001629540', coach: 'B2', seat: '72 / SIDE UPPER' },
      'cs25bt031@iitdh.ac.in': { pnr: '3001629540', coach: 'B2', seat: '70 / UPPER' },
      'is25bm036@iitdh.ac.in': { pnr: '3001629540', coach: 'B2', seat: '71 / SIDE LOWER' },
      'ec25bt016@iitdh.ac.in': { pnr: '3001629540', coach: 'B2', seat: '65 / LOWER' },
      'ch25bt016@iitdh.ac.in': { pnr: '3001629540', coach: 'B2', seat: '68 / LOWER' },
      'is23bm019@iitdh.ac.in': { pnr: '3001632192', coach: 'B2', seat: '59 / UPPER' },
      'mc25bt012@iitdh.ac.in': { pnr: '5001636955', coach: 'BE1', seat: '48 / SIDE UPPER' },
      'ee26bt005@iitdh.ac.in': { pnr: '5001632882', coach: 'B1', seat: '18 / MIDDLE' },
      'cs25bt043@iitdh.ac.in': { pnr: '5001632882', coach: 'B1', seat: '19 / UPPER' },
      'is26bsp12@iitdh.ac.in': { pnr: '5001632882', coach: 'B1', seat: '23 / SIDE LOWER' },
      'ch25bt018@iitdh.ac.in': { pnr: '5001632882', coach: 'B1', seat: '24 / SIDE UPPER' },
      'me26bt016@iitdh.ac.in': { pnr: '5001634178', coach: 'BE1', seat: '49 / LOWER' },
      'is26bsc01@iitdh.ac.in': { pnr: '5001634178', coach: 'BE1', seat: '50 / MIDDLE' },
      'cs24bt032@iitdh.ac.in': { pnr: '5001634178', coach: 'BE1', seat: '51 / UPPER' },
      'is26bsb05@iitdh.ac.in': { pnr: '5001634178', coach: 'BE1', seat: '52 / LOWER' },
      'me26mt019@iitdh.ac.in': { pnr: '5001634178', coach: 'BE1', seat: '53 / MIDDLE' },
      'ch24bt021@iitdh.ac.in': { pnr: '5001634178', coach: 'BE1', seat: '54 / UPPER' },
      'ep26bt026@iitdh.ac.in': { pnr: '7001638486', coach: 'B1', seat: '46 / UPPER' },
      'is26bsp13@iitdh.ac.in': { pnr: '7001638486', coach: 'B1', seat: '48 / SIDE UPPER' },
      'ma25dpp01@iitdh.ac.in': { pnr: '7001638486', coach: 'B1', seat: '40 / SIDE UPPER' },
      'is25bm038@iitdh.ac.in': { pnr: '7001638486', coach: 'B1', seat: '64 / SIDE UPPER' },
      'ep25bt024@iitdh.ac.in': { pnr: '5001674470', coach: 'RAC', seat: '9' },
      'me25bt026@iitdh.ac.in': { pnr: '1001636325', coach: 'B1', seat: '51 / UPPER' },
      'cs25bt030@iitdh.ac.in': { pnr: '1001636325', coach: 'B1', seat: '52 / LOWER' },
      'ep26bt009@iitdh.ac.in': { pnr: '1001636325', coach: 'B1', seat: '53 / MIDDLE' },
      'ee24msp04@iitdh.ac.in': { pnr: '1001636325', coach: 'B1', seat: '54 / UPPER' },
      'cs24bt012@iitdh.ac.in': { pnr: '1001636325', coach: 'B1', seat: '45 / MIDDLE' },
      'ce26bt019@iitdh.ac.in': { pnr: '5001632882', coach: 'B1', seat: '21 / MIDDLE (Ticket: MADHVESH DEULKAR)' },
      'mc26bt013@iitdh.ac.in': { pnr: '5001632882', coach: 'B1', seat: '22 / UPPER (Ticket: DIGVIJAY KIRGAT)' },
      'is24bm004@iitdh.ac.in': { pnr: '1001638003', coach: 'B2', seat: '18 / MIDDLE' },
    };
    const rt = RETURN_TICKETS[emailKey];
    if (rt) {
      db.tickets.push(mk('L3', rt.coach, rt.seat, rt.pnr, PNR_LINKS[rt.pnr] ?? null));
    } else {
      db.tickets.push(mk('L3', 'Self-booked', 'Booked personally', 'Self-booked', null));
    }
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
