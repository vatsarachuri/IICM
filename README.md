# ContingentOS · IIT Dharwad Inter-IIT Contingent App

Private, invite-only PWA for ~165 contingent members: personal schedule + reminders, tickets, live map with
host-set common points, overall & club-wise attendance (QR/code), evidence-backed contentions, announcements,
lost & found, SOS, roster/roles/audit log.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Auth, Postgres+RLS, Realtime, Storage) ·
Leaflet + OpenStreetMap tiles (no API key, no billing) · PWA (installable, offline shell).

## 1. Run it now (demo mode — no backend)
```bash
npm install
npm run dev        # http://localhost:3000
```
With no env vars the app runs on seeded demo data stored in the browser (165 members across your 8 clubs,
illustrative events/trains). Pick a persona on the login screen. Attendance demo code: `MND26Z`.
All demo names, dates, train numbers and venues are **placeholders** — replace with the real IICM 9.0 data.

### Tests
```bash
npm test           # app logic, screens, and supabase/schema.sql run in an in-process Postgres (PGlite)
```
The database tests use stand-ins for Supabase's `auth` and `storage`; they do not replace a run against a real project.

## 2. Go live (Supabase)
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run. Then run the **BOOTSTRAP THE HOST** block at the bottom of that
   file (put your own email; it also inserts the 8 clubs).
3. Authentication → URL Configuration → add your site URL (and `http://localhost:3000`) as redirect URLs.
4. `cp .env.example .env.local` and fill `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (Project Settings → API). **Never** put the service-role key in the frontend.
5. `npm run dev` → sign in with your email (magic link) → enter invite code `HOST-0001`.
6. People → **Import**: paste `name, email, phone, club, bus` rows → invite codes are generated → share via WhatsApp.
   Members sign in with the roster email and enter their code (server checks email match + single use).
7. Optional privacy cron (Supabase → Database → Cron): `select public.purge_expired_locations();` every 15 min.

## 3. Deploy (Vercel)
1. Push to GitHub → vercel.com → Import → framework auto-detected as Next.js.
2. Add the two env vars → Deploy → add your custom domain (HTTPS is automatic; required for PWA/geolocation/push).
3. Share the URL. Android: Chrome → *Install app*. iPhone: Safari → Share → *Add to Home Screen*
   (required for notifications on iOS).

## 4. Cost (planning numbers, verify current pricing)
| Item | Free tier | Production |
|---|---|---|
| Vercel | Hobby $0 | Pro ~$20/mo |
| Supabase | Free $0 (pauses after inactivity) | Pro ~$25/mo |
| Maps (OSM/CARTO tiles) | $0 | $0 (light use; swap to MapTiler/Stadia if you outgrow fair use) |
| Domain | — | ~₹800–1,500/yr |
For one trip: Free tiers are fine for the pilot; switch Supabase to Pro for the 2–3 weeks of the trip (~₹2,100/mo).

## 5. How the pieces map to your requirements
| Requirement | Where |
|---|---|
| Org-only authorization | invite codes + email match (`claim_invite`), RLS on every table |
| Travel plan + tickets | `Tickets.tsx`, tables `travel_legs`, `tickets`, private `tickets` bucket |
| Personal event schedule + reminders | `Schedule.tsx`, `lib/notify.ts` (24 h / 2 h / 30 min before reporting), `.ics` export |
| Map: Delhi/Gaya/Mandi/Kharagpur | `MapScreen.tsx`, `lib/geo.ts` (city chips + landmarks) |
| Host common point | Map → *Add common point* → tap map → publishes + urgent announcement |
| Attendance all / club-wise | `Attendance.tsx` — roster, club cards, QR (time-limited), CSV export, audit-logged corrections |
| Contentions with proof | `Contentions.tsx` — proof mandatory, SHA-256 seal, review workflow, append-only history |
| Tickets per person | `Tickets.tsx` boarding-pass cards + QR |
| Extras | SOS, announcements, lost & found, bus rosters/convoy status, audit log, CSV import/export, offline cache |

## 6. Known limits / next steps (be aware)
- **Cloud mode was written against the Supabase API but not tested against a live project here** — run the
  checklist: login → claim → import roster → create event → check-in → ticket upload → contention upload.
- **Reminders** fire while the app/PWA is alive (service worker + in-app scheduler). For guaranteed background
  push, add Web Push (VAPID) + a Supabase Edge Function on a cron that reads `events` and sends to stored
  `push_subscriptions` (or use FCM). The `public/sw.js` already handles `push` events.
- **Attendance code** is readable via API by signed-in members (needed for history). For stricter anti-proxy
  attendance, move `code` into a staff-only `att_codes` table and expose check-in only through `check_in()`.
- Location rows self-expire (`expires_at`) and are visible only to signed-in members; GPS accuracy on iOS PWAs is
  foreground-only.
- Expense tracker and per-club chat from the plan are not built yet.
- Web Push also needs a `push_subscriptions` table and a subscribe step; neither exists yet.
- There is no offline write queue: offline you can read saved data, but changes made offline are not sent later.
- Map tiles are not cached for offline use.
- Next.js 14 has open security advisories that are only fixed in Next 16 (`npm audit`).

## Structure
```
app/            layout, global styles, single-page router (hash based)
components/     Shell, Login, Home, Schedule, MapScreen(+MapCanvas), Attendance, Tickets, Contentions, Misc
lib/            store (demo ⇄ Supabase sync + realtime), types, seed, notify, geo, utils
supabase/       schema.sql  (tables, RLS, RPCs, storage policies, realtime)
public/         manifest, service worker, icons
```
