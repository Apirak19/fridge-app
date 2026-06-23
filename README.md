# 🧊 Fridge Tracker

A mobile-first PWA to track what's in your fridge and its expiry, see what you can cook
(with calories), and record grocery prices — built to **save money** by cutting waste and
buying smarter. Runs on a **$0 cloud stack** (React PWA + Supabase free tier).

See [REQUIREMENTS.md](REQUIREMENTS.md) for the full plan and feature roadmap.

## What works today

- **Fridge inventory** with category-based **estimated expiry**, colour-coded status, soonest-first.
- **Barcode scanning** (phone camera) → auto-fills name + calories via Open Food Facts.
- **Menus**: ranked **cook-now** (uses soonest-to-expire items first) and **almost-cookable**, with **calories per serving**.
- **Spending**: log purchases, monthly + all-time totals.
- **Waste log**: tossing an item records its estimated cost; monthly "wasted" total.
- **Smart shopping list**: auto-suggests low-stock + almost-cookable items, never what you already own.
- **Settings**: currency, display name, and **expiry push notifications** (opt-in).

## Setup (≈10 min, all free)

### 1. Create a Supabase project
1. Sign up at [supabase.com](https://supabase.com) → **New project** (free tier).
2. In the project, open **SQL Editor** → paste the contents of
   [supabase/schema.sql](supabase/schema.sql) → **Run**. This creates all tables, the
   per-user Row-Level Security policies, and seed categories.
3. Go to **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. (Optional) **Authentication → Providers → Email**: for the fastest start, turn *off*
   "Confirm email" so you can sign in immediately.

### 2. Configure the app
```bash
cp .env.example .env.local
```
Edit `.env.local`:
```
VITE_SUPABASE_URL=https://YOUR-PROJECT-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
# Optional (only needed for push notifications — see below):
VITE_VAPID_PUBLIC_KEY=
```

### 3. Run it
```bash
npm install
npm run dev
```
Open the printed URL (e.g. http://localhost:5173), create an account, and start adding items.

### 4. Build for production
```bash
npm run build      # outputs static files to dist/
npm run preview    # preview the production build locally
```

## Deploy (free public website)

`dist/` is a static bundle — host it on any free static host:

- **Cloudflare Pages / Netlify / Vercel**: connect the repo, build command `npm run build`,
  output dir `dist`. Add the `VITE_*` variables as environment variables in the host's dashboard.
- Add your deployed origin to **Supabase → Authentication → URL Configuration** (Site URL +
  redirect URLs) so email/magic-link auth redirects back correctly.

That's the whole $0 stack: static host (free) + Supabase (free).

## Sign in with Google (optional)

The **Continue with Google** button uses Supabase's Google OAuth provider. The frontend
needs no extra config (no `.env` changes) — set it up in the dashboards:

1. **Google Cloud Console** → create/select a project → **APIs & Services → OAuth consent
   screen** (configure once; while in "Testing" add your Google account as a test user).
2. **APIs & Services → Credentials → Create credentials → OAuth client ID** → type
   **Web application**.
3. Under **Authorized redirect URIs**, add your Supabase callback:
   `https://<PROJECT_REF>.supabase.co/auth/v1/callback`
   (Supabase shows this exact URL on the provider page in step 5.)
4. Copy the **Client ID** and **Client secret**.
5. **Supabase dashboard → Authentication → Providers → Google** → toggle on, paste the
   Client ID + secret → **Save**.
6. **Supabase → Authentication → URL Configuration** → set **Site URL** and add your app
   origins to **Redirect URLs** (e.g. `http://localhost:5173` for dev and your deployed URL).

Then click **Continue with Google** — you bounce to Google and back, signed in. The
session is picked up automatically (the client has `detectSessionInUrl` enabled).

## Push notifications (optional, also free)

The client subscription UI is built ([src/lib/push.ts](src/lib/push.ts), Settings page).
To actually *deliver* daily expiry reminders you still need to add the backend:

1. Generate VAPID keys: `npx web-push generate-vapid-keys`. Put the **public** key in
   `VITE_VAPID_PUBLIC_KEY`; keep the **private** key for the Edge Function secret.
2. Create a Supabase **Edge Function** `send-expiry-reminders` that finds each user's
   soon-to-expire items and sends Web Push.
3. Schedule it daily with **pg_cron**.

See [REQUIREMENTS.md](REQUIREMENTS.md) §6.2 for the pipeline. Until then, in-app expiry
status, ranking, waste log, and the shopping list all work without any push setup.

## Tech

React 18 · TypeScript · Vite · Tailwind · React Router · `@zxing/browser` (barcode) ·
`vite-plugin-pwa` (offline + push SW) · Supabase (Postgres + Auth + RLS) · Open Food Facts.
