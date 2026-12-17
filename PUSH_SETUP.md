# Go-live checklist (push, code login, QR, APK)

1. **Supabase**
   - SQL Editor: run `supabase/patch_push_and_code_login.sql`. First replace `<PROJECT_REF>` and `<PUSH_SECRET>` (any long random string) in it.
   - Authentication → Providers → turn ON "Allow anonymous sign-ins".
   - Authentication → Rate Limits → raise "Anonymous sign-ins" (default 30/hour/IP; a shared venue/campus IP will hit it).
2. **VAPID keys**: `npx web-push generate-vapid-keys`
3. **Edge Function**
   - `supabase functions deploy send-push --no-verify-jwt`
   - `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@x.com PUSH_SECRET=<same as SQL>`
4. **Vercel env vars**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (the public key). Redeploy.
5. **Android app**: pwabuilder.com → enter your Vercel URL → Android package. Put the package name + SHA-256 it gives into `public/.well-known/assetlinks.json`, redeploy. Then scanning the QR with the phone camera opens the app.
6. **iPhone**: Safari → Share → Add to Home Screen, open from there (push only works from the Home Screen icon). QR from the camera opens Safari, so use the in-app "Scan QR" button.
7. **Pilot** on 3 phones (1 Android, 1 iPhone, 1 low-end) before sending to all 160: login with code, enable alerts, post a test announcement, scan a session QR, share location.

Notes: codes are the login, so send them privately (one per person). Location only updates while the app is open (screen stays awake while sharing).
