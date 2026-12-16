export type Role = 'host' | 'poc' | 'club_coordinator' | 'participant';
export type Perm = 'attendance' | 'travel' | 'contentions' | 'announce' | 'meeting_points' | 'events' | 'people';

export interface Club { id: string; name: string; color: string; coordinator_id: string | null }

export interface Profile {
  id: string;
  auth_id?: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  club_id: string | null;
  perms: Perm[];
  bus: string | null;
  claimed: boolean;
  avatar_hue: number;
}
export interface Invite { id: string; profile_id: string; code: string }

export interface EventT {
  id: string;
  title: string;
  category: string;
  club_id: string | null; // null = whole contingent
  start_time: string;
  end_time: string;
  reporting_time: string;
  venue: string;
  city: string;
  coordinator: string;
  instructions: string;
}
export interface EventParticipant { id: string; event_id: string; user_id: string }

export interface AttSession {
  id: string;
  title: string;
  event_id: string | null;
  scope: 'all' | 'club';
  club_id: string | null;
  created_by: string;
  created_at: string;
  code: string;
  expires_at: string | null;
  open: boolean;
}
export type AttStatus = 'present' | 'absent' | 'excused';
export interface Attendance {
  id: string;
  session_id: string;
  user_id: string;
  status: AttStatus;
  method: 'manual' | 'qr';
  marked_by: string | null;
  marked_at: string;
}

export interface MeetingPoint {
  id: string;
  name: string;
  description: string;
  lat: number;
  lng: number;
  city: string;
  deadline: string | null;
  created_by: string;
  created_at: string;
}
export interface Loc { id: string; lat: number; lng: number; updated_at: string; expires_at: string }
export interface SosAlert { id: string; user_id: string; lat: number | null; lng: number | null; created_at: string; resolved: boolean }

export type LegStatus = 'scheduled' | 'boarding' | 'departed' | 'arrived' | 'delayed';
export interface TravelLeg {
  id: string;
  label: string;
  mode: 'train' | 'bus' | 'flight';
  number: string;
  origin: string;
  destination: string;
  departure: string;
  arrival: string;
  group_name: string | null; // e.g. "Bus 1" (null = whole contingent)
  status: LegStatus;
}
export interface Ticket {
  id: string;
  user_id: string;
  leg_id: string;
  pnr: string;
  coach: string;
  seat: string;
  file_path: string | null;
}

export type ContentionStatus = 'submitted' | 'under_review' | 'verified' | 'escalated' | 'rejected' | 'closed';
export interface StoredFile { name: string; path: string; type: string; sha256?: string }
export interface Contention {
  id: string;
  submitted_by: string;
  target_iit: string;
  event_name: string;
  description: string;
  occurred_at: string;
  location: string;
  witness: string;
  status: ContentionStatus;
  review_note: string;
  evidence: StoredFile[];
  history: { at: string; by: string; status: ContentionStatus; note: string }[];
  integrity_hash: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: 'normal' | 'urgent';
  club_id: string | null;
  created_by: string;
  created_at: string;
}
export interface LostFound {
  id: string;
  kind: 'lost' | 'found';
  title: string;
  description: string;
  location: string;
  photo_path: string | null;
  reported_by: string;
  created_at: string;
  resolved: boolean;
}
export interface AuditLog { id: string; actor_id: string; action: string; detail: string; created_at: string }

export interface DB {
  clubs: Club[];
  profiles: Profile[];
  invites: Invite[];
  events: EventT[];
  event_participants: EventParticipant[];
  att_sessions: AttSession[];
  attendance: Attendance[];
  meeting_points: MeetingPoint[];
  locations: Loc[];
  sos_alerts: SosAlert[];
  travel_legs: TravelLeg[];
  tickets: Ticket[];
  contentions: Contention[];
  announcements: Announcement[];
  lost_found: LostFound[];
  audit_logs: AuditLog[];
}
export type TableName = keyof DB;
export const TABLES: TableName[] = [
  'clubs', 'profiles', 'invites', 'events', 'event_participants', 'att_sessions', 'attendance',
  'meeting_points', 'locations', 'sos_alerts', 'travel_legs', 'tickets', 'contentions',
  'announcements', 'lost_found', 'audit_logs',
];
export const emptyDB = (): DB => ({
  clubs: [], profiles: [], invites: [], events: [], event_participants: [], att_sessions: [], attendance: [],
  meeting_points: [], locations: [], sos_alerts: [], travel_legs: [], tickets: [], contentions: [],
  announcements: [], lost_found: [], audit_logs: [],
});
