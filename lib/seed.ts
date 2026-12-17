import { DB, emptyDB, Profile, Perm, EventT, Club, TravelLeg, Ticket, Attendance, AttStatus } from './types';

/**
 * DEMO DATA. The event schedule and deadlines below come from the IICM schedule workbook. People, teams, travel,
 * tickets and train numbers are still ILLUSTRATIVE placeholders.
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
  { name: 'Aesthetica', color: '#cfcfcf', count: 11, focus: 'Fine Arts' },
  { name: 'Focus', color: '#ffd9a8', count: 6, focus: 'Film, Photo & Digital' },
  { name: 'Eunoia', color: '#e55a00', count: 18, focus: 'Literary' },
  { name: 'Rhapsody', color: '#ffb870', count: 17, focus: 'Music' },
];

/**
 * Meet schedule, transcribed from "IICM Schedule.xlsx", sheet 1. Times follow the coloured blocks
 * (practice, event, ceremony), not the yellow buffer around them.
 * [day of December, start hour, length in hours, title, category, venue]
 */
type Slot = [number, number, number, string, string, string];
const APD_ROOMS_26 = 'A11 1B, A10 (1A-1D, 2A-2C, 3A-3C), A13 (2A-2C)';
export const SCHEDULE: Slot[] = [
  // Day 0
  [25, 8, 7, 'Group Dance · Practice', 'Dance', 'Stage (Football)'],
  [25, 9, 13, 'Band · Soundcheck', 'Music', 'Stage (Mind Tree)'],
  [25, 9, 12, 'Stage Play · Practice', 'Theatre', 'Auditorium'],
  [25, 10, 4, 'Cryptic Crossword', 'Literary', 'A17 2A, A17 2B'],
  [25, 11, 6, 'Filmmaking & Photography · Camera Registration', 'Photography', 'A13 1A'],
  [25, 11, 10, 'Solo Singing', 'Music', 'Hall A'],
  [25, 12, 15, 'Street Play · Practice', 'Theatre', 'Ganga-Yamuna Compound'],
  [25, 12, 6, 'Charcoal Art', 'Fine Arts', 'SAC Hall / Peepal'],
  [25, 13, 4, 'Hindi Story Writing', 'Literary', 'A17 1B'],
  [25, 15, 11, 'Scrabble', 'Literary', 'A19 Conference Room'],
  [25, 17, 7, 'Group Dance', 'Dance', 'Stage (Football)'],
  [25, 17, 6, '3D Sculpting Battle', 'Fine Arts', 'A11 1A, A11 1B'],
  [25, 22, 3, 'Mime · Practice', 'Theatre', 'Auditorium'],
  // Day 1
  [26, 8, 8, 'Group Dance · Practice', 'Dance', 'Stage (Football)'],
  [26, 8, 14, 'Stage Play', 'Theatre', 'Auditorium'],
  [26, 8, 5, 'Live Sketching', 'Fine Arts', 'SAC Hall / Peepal'],
  [26, 9, 4, 'Band · Soundcheck', 'Music', 'Stage (Mind Tree)'],
  [26, 9, 6, 'General Quiz', 'Quiz', 'A18 1, A18 2'],
  [26, 9, 8, 'Mushaira', 'Literary', 'A13 3A'],
  [26, 9, 14, 'APD', 'Literary', APD_ROOMS_26],
  [26, 9, 11, 'Street Play', 'Theatre', 'Ganga-Yamuna Compound'],
  [26, 10, 24, 'Design Marathon', 'Digital', 'A11 1A'],
  [26, 10, 2, 'Mixology', 'Culinary', 'Alder'],
  [26, 13, 2, 'Mixology', 'Culinary', 'Alder'],
  [26, 14, 9, 'Pair on Stage', 'Music', 'Stage (Mind Tree)'],
  [26, 14, 2, 'English Poetry Writing', 'Literary', 'A17 1B'],
  [26, 14, 8, 'Costume Design', 'Fine Arts', 'SAC Hall / Peepal'],
  [26, 17, 7, 'Group Dance', 'Dance', 'Stage (Football)'],
  [26, 17, 6, 'Sports Quiz', 'Quiz', 'A18 1, A18 2'],
  [26, 20, 4, 'English Story Writing', 'Literary', 'A17 1B'],
  [26, 23, 4, 'Mime', 'Theatre', 'Auditorium'],
  // Day 2
  [27, 8, 14, 'Stage Play', 'Theatre', 'Auditorium'],
  [27, 9, 16, 'Standup', 'Theatre', 'A13 1A'],
  [27, 9, 8, 'English Poetry Slam', 'Literary', 'A13 3A'],
  [27, 9, 14, 'APD', 'Literary', 'A11 1B, A10 (1A-1D, 2A)'],
  [27, 9, 11, 'Street Play', 'Theatre', 'Ganga-Yamuna Compound'],
  [27, 10, 10, 'Fashion · Practice', 'Fashion', 'Stage (Football)'],
  [27, 10, 6, 'SBT Quiz', 'Quiz', 'A18 1, A18 2'],
  [27, 10, 2, 'Tag Team', 'Culinary', 'Alder'],
  [27, 11, 8, 'Band', 'Music', 'Stage (Mind Tree)'],
  [27, 11, 10, 'Just Duet · Practice', 'Dance', 'OAT'],
  [27, 11, 2, 'Hindi Poetry Writing', 'Literary', 'A17 1B'],
  [27, 12, 2, 'Tag Team', 'Culinary', 'Alder'],
  [27, 12, 5, 'Canvas Painting', 'Fine Arts', 'SAC Hall / Peepal'],
  [27, 18, 6, 'India Quiz', 'Quiz', 'A18 1, A18 2'],
  [27, 23, 4, 'Mime', 'Theatre', 'Auditorium'],
  // Day 3
  [28, 7, 6, 'MELA Quiz', 'Quiz', 'A18 1, A18 2'],
  [28, 8, 8, 'Mono Acting', 'Theatre', 'Auditorium'],
  [28, 9, 8, 'JAM', 'Literary', 'A13 1A'],
  [28, 10, 8, 'Hindi Poetry Slam', 'Literary', 'A13 3A'],
  [28, 10, 15, 'Improv', 'Theatre', 'A11 1A'],
  [28, 10, 2, 'Cook Off', 'Culinary', 'Alder'],
  [28, 11, 8, 'Band', 'Music', 'Stage (Mind Tree)'],
  [28, 13, 9, 'Fashion Show', 'Fashion', 'Stage (Football)'],
  [28, 13, 2, 'Cook Off', 'Culinary', 'Alder'],
  [28, 14, 7, 'TLC Quiz', 'Quiz', 'A18 1, A18 2'],
  [28, 17, 6, 'Filmmaking Screening · Online', 'Filmmaking', 'A18 1'],
  [28, 17, 5, 'SPIC MACAY Event', 'General', 'Auditorium'],
  [28, 18, 9, 'Just Duet', 'Dance', 'OAT'],
  [28, 23, 3, 'Stage Play', 'Theatre', 'Auditorium'],
  // Day 4
  [29, 8, 8, 'Mono Acting', 'Theatre', 'Auditorium'],
  [29, 8, 6, 'HELM Quiz', 'Quiz', 'A18 1, A18 2'],
  [29, 9, 8, 'JAM', 'Literary', 'A13 1A'],
  [29, 9, 11, 'Classical Solo', 'Music', 'Hall A'],
  [29, 10, 6, 'Photoshop Battle', 'Digital', 'A11 1A, A11 1B'],
  [29, 11, 6, 'Filmmaking Screening · Offline', 'Filmmaking', 'A18 1'],
  [29, 12, 5, 'Street Battle', 'Dance', 'Ganga-Yamuna Compound'],
  [29, 17, 2, 'Closing Ceremony', 'Ceremony', 'Auditorium'],
  [29, 19, 4, 'Pronite', 'Ceremony', 'Stage (Football)'],
];

/**
 * Sheet 2, "Submission and release deadline": [day of December, hour, minute, title, category].
 * "EOD" is 23:59. Theme releases already past on 16 Dec are left out.
 */
export const DEADLINES: [number, number, number, string, string][] = [
  [17, 23, 59, 'Group Dance · Track submission', 'Dance'],
  [18, 23, 59, 'Just Duet · Track submission', 'Dance'],
  [20, 23, 59, 'Stage Play · Details and requirements due', 'Theatre'],
  [20, 23, 59, 'Mono Act · Requirements due', 'Theatre'],
  [24, 23, 59, 'Fashion Show · Track submission', 'Fashion'],
  [24, 23, 59, 'Photography Competition · Submission', 'Photography'],
  [24, 23, 59, 'Online Photostory · Submission', 'Photography'],
  [25, 18, 0, 'Online Short Filmmaking · Submission', 'Filmmaking'],
  [25, 18, 0, 'Street Photo · Theme release', 'Photography'],
  [25, 21, 0, '51hr Short Film · Theme release', 'Filmmaking'],
  [25, 23, 59, 'Online Modelling · Submission', 'Fashion'],
  [27, 10, 0, 'Design Marathon · Submission', 'Digital'],
  [27, 23, 59, 'Street Photo · Submission', 'Photography'],
  [27, 23, 59, '3D Animation · Submission', 'Digital'],
  [28, 0, 0, '51hr Short Film · Submission', 'Filmmaking'],
  [28, 23, 59, 'Online Graphic Design · Submission', 'Digital'],
];

/** Which club (index into CLUB_DEFS) each category belongs to; others have no club. */
const CLUB_OF: Record<string, number> = { Dance: 0, Quiz: 1, Fashion: 2, Theatre: 3, 'Fine Arts': 4, Filmmaking: 5, Photography: 5, Digital: 5, Literary: 6, Music: 7 };
/** Demo only: how many members of each club are entered in its events. */
const TEAM_SIZE = [24, 6, 14, 12, 8, 6, 8, 10];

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
  const clubId = (category: string) => (category in CLUB_OF ? clubs[CLUB_OF[category]].id : null);
  const sheetNotes = (title: string, category: string) => [
    /Film|Photo(?!shop)|Graphic|3D Animation|Design Marathon/.test(title) ? 'Submission room for Digital Arts, Film-making and Photography: A13-3A (Day 0).' : '',
    category === 'Music' && !/Soundcheck/.test(title) ? 'Submit the setlist and lyrics sheet (if any) at least 1 hour before the event.' : '',
    title === 'APD' ? 'There is an online test for adjudicators; the sheet gives no date.' : '',
  ].filter(Boolean).join(' ');
  const slots = SCHEDULE.map(([day, hour, hours, title, category, venue], i): EventT => ({
    id: `e${i + 1}`, title, category, club_id: clubId(category),
    start_time: at(day, hour), end_time: at(day, hour + hours), reporting_time: at(day, hour, -30),
    venue, city: 'Mandi', coordinator: '', instructions: sheetNotes(title, category),
  }));
  // a deadline is a moment: start, end and reporting time are the same, so reminders count down to it
  const due = DEADLINES.map(([day, hour, minute, title, category], i): EventT => {
    const when = at(day, hour, minute);
    return {
      id: `d${i + 1}`, title, category, club_id: clubId(category), start_time: when, end_time: when, reporting_time: when,
      venue: 'Submission', city: 'Mandi', coordinator: '', instructions: sheetNotes(title, category),
    };
  });
  db.events = [...slots, ...due];
  // participants: a team from the owning club; everyone for ceremonies and general events; culinary is open entry
  let epId = 0;
  db.events.forEach((e) => {
    const ci = clubs.findIndex((c) => c.id === e.club_id);
    const who = ci >= 0 ? db.profiles.filter((p) => p.club_id === e.club_id).slice(0, TEAM_SIZE[ci])
      : e.category === 'Culinary' ? [] : db.profiles;
    who.forEach((p) => db.event_participants.push({ id: `ep-${++epId}`, event_id: e.id, user_id: p.id }));
  });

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
    { id: 'an2', title: 'Submission room', body: 'Digital Arts, Film-making and Photography submissions: room A13-3A (Day 0).', priority: 'normal', club_id: null, created_by: hostId, created_at: new Date(Date.now() - 36e5 * 2).toISOString() },
  ];
  db.lost_found = [
    { id: 'lf1', kind: 'found', title: 'Black power bank (10000 mAh)', description: 'Found near LT-1 charging point.', location: 'LT-1', photo_path: null, reported_by: db.profiles[12].id, created_at: new Date(Date.now() - 36e5 * 20).toISOString(), resolved: false },
  ];
  db.contentions = [
    {
      id: 'c1', submitted_by: db.profiles[30].id, target_iit: 'IIT Bombay', event_name: 'General Quiz',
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
