# Garage Stock – car accessories inventory admin

React + Vite + Tailwind frontend, Vercel Functions backend (`/api`), Supabase (Postgres + Storage).

## Security model
- The browser never talks to Supabase. Tables have RLS enabled with **no policies**, and the storage bucket has **no write policies**, so the publishable key can't read or write anything.
- `api/auth.js` checks `ADMIN_PASSWORD` (constant-time) and sets an HTTP-only, SameSite=Strict, HMAC-signed 12-hour cookie.
- `api/[...path].js` verifies that cookie on every call, then uses `SUPABASE_SERVICE_ROLE_KEY` for data and image uploads.

## Setup
1. **Supabase:** SQL Editor → paste `supabase/schema.sql` → Run.
2. **Vercel env vars** (Project Settings → Environment Variables, all environments):
   - `SUPABASE_URL` = `https://zzgcybugyzavvzenabip.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` = your service role / secret key (mark Sensitive; never a `VITE_` variable)
   - `ADMIN_PASSWORD` = a long passphrase
   - optional `SESSION_SECRET` = random string
3. **Deploy:** import the Git repo in Vercel (Vite preset is auto-detected, `vercel.json` included).
4. **Local dev:** `npm i -g vercel`, `vercel link`, `vercel env pull .env.local`, then `npm start` → http://localhost:3000
