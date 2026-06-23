# Fridge Tracker — Requirements

A mobile-first web app to track what's in your refrigerator, what you can cook with it,
how many calories each menu has, and what your groceries cost — all on a **$0 cloud stack**.

---

## 1. Vision

> "What's in my fridge, what's about to go off, what can I cook right now, how many
> calories is that, and how much have I been spending?"

The app answers those questions from a single place, on a phone, installable to the home
screen (PWA), with no recurring hosting bill.

---

## 2. Functional requirements

### R1 — Track fridge inventory + estimated expiry
- Add an item with **name, category, quantity, unit, purchase date**.
- The app **estimates the expiry date** when none is given, using a per-category default
  shelf life (e.g. Fresh meat 3 days, Dairy 7, Eggs 21, Frozen 90, Condiments 180).
  - Estimated dates are flagged (`is_estimated_expiry`) so the user knows it's a guess and can override.
- Add by **barcode scan** (phone camera) to auto-fill name + calories.
- Edit / consume / delete items. Quantity reaching 0 removes it from "what's available".
- **Expiry status** on every item: fresh → expiring soon (e.g. ≤ 3 days) → expired,
  with clear color coding and sorting (soonest-to-expire first).

### R2 — Calculate remaining ingredients → show cookable menus
- Treat current inventory (quantity > 0, not expired) as the **available ingredient pool**.
- For each recipe, compare its ingredients against the pool and compute a **match**:
  - **Cookable now** — all ingredients available in sufficient quantity.
  - **Almost** — missing a small number of ingredients (show what's missing).
- Prioritise recipes that **use soon-to-expire items** (reduce waste).
- Recipes can be **user-created** (`source = 'own'`) or pulled from an external API
  (`source = 'api'`). Missing ingredients can be pushed to the shopping list.

### R3 — Show calories of each menu
- Each ingredient carries calories (per-100g from barcode/nutrition lookup, or manual).
- A recipe shows **total calories** and **calories per serving**.
- Calorie data is sourced/cached from **Open Food Facts** by barcode where possible.

### R4 — Record the price of each buy-in
- Log every purchase: **item, quantity, unit, unit price / total price, currency,
  store, purchase date**.
- Purchases are kept **even after the item is consumed** (so spend history survives).
- Spend views: **total over a period, by category/item, trend over time** (charts).
- Optional: estimated cost of wasted food (waste log) to quantify money lost.

### R5 — Public website + cloud database, at no cost
- Publicly reachable URL (anyone can sign up and use it).
- Cloud-hosted database with per-user data isolation.
- **No recurring cost** — everything must fit within free tiers.

---

## 3. Non-functional requirements

| Area | Requirement |
|---|---|
| **Cost** | $0/month — static hosting free tier + Supabase free tier. No paid services. |
| **Mobile-first** | Designed for phone screens; installable PWA, works offline for viewing. |
| **Auth & privacy** | Sign-in via email/password, magic link, or **Google OAuth**. Each user sees only their own data, enforced server-side via Row-Level Security. |
| **Performance** | Inventory/expiry queries indexed by `(user_id, expiry_date)`. |
| **Offline** | Service worker caches the app shell; last-loaded data viewable offline. |
| **Notifications** | **Committed for v1:** Web Push expiry reminders — a daily scheduled job pushes to the user's phone for items expiring soon. |
| **Internationalisation** | Per-user currency (default `THB`). |

---

## 4. Data model (what gets stored)

Implemented in [supabase/schema.sql](supabase/schema.sql); shapes mirrored in [src/lib/types.ts](src/lib/types.ts).

| Table | Purpose | Maps to |
|---|---|---|
| `profiles` | One row per user; display name + currency. | — |
| `categories` | Reference data: default shelf life + icon per food type. | R1 |
| `inventory_items` | What's in the fridge: qty, unit, purchase/expiry date, barcode, calories. | **R1** |
| `food_nutrition` | Global cache of `barcode → calories` from Open Food Facts. | R3 |
| `purchases` | Every buy-in with price, store, date (kept after consumption). | **R4** |
| `recipes` | Cookable menus (own or API), servings, total calories. | **R2, R3** |
| `recipe_ingredients` | Ingredients + per-ingredient calories for each recipe. | **R2, R3** |
| `waste_log` | Thrown-away items + estimated cost. | R4 (money saved) |
| `shopping_list` | Smart list (low-stock / recipe / manual) that won't repeat what you own. | R2/R4 |
| `push_subscriptions` | Web Push endpoints per device for expiry reminders. | NFR |

All user-owned tables use **Row-Level Security** scoped to `auth.uid()`, so the shared
public anon key in the frontend can never expose another user's data.

---

## 5. Tech stack (the $0 cloud part)

Per [package.json](package.json):

- **Frontend:** React 18 + TypeScript + Vite, Tailwind CSS, React Router. PWA via
  `vite-plugin-pwa`. Charts via `recharts`. Barcode scanning via `@zxing/browser`.
- **Backend / DB / Auth:** **Supabase** (Postgres + Auth + Row-Level Security +
  Edge Functions + pg_cron) — free tier.
- **Nutrition data:** **Open Food Facts** public API (free, by barcode).
- **Hosting:** static build deployed to a free static host (e.g. Cloudflare Pages /
  Vercel / Netlify / GitHub Pages).
- **Push (v1):** Web Push via a Supabase **Edge Function** on a **pg_cron** daily
  schedule; VAPID keys (private key = Edge Function secret). The service worker handles
  `push` / `notificationclick`. All free on the Supabase free tier.

Config required at deploy time — see [.env.example](.env.example):
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`.

> **$0 boundary:** the design must stay within Supabase free-tier limits (database size,
> monthly active users, Edge Function invocations) and a static-host free tier. No feature
> may require a paid add-on.

---

## 6. Money-saving feature set (the core goal)

The whole point of the app is to **save money**, two ways: **stop wasting food** and
**buy smarter**. v1 commits to the highest-impact, lowest-cost bundle (anti-waste +
smart shopping); pricing and budget intelligence are deferred to later extensions.

### 6.1 — v1, committed: anti-waste + smart shopping

| Feature | What it does | Status in code |
|---|---|---|
| **Expiry surfacing (in-app)** | Every item shows *fresh / use-soon / today-tomorrow / expired* with colour + soonest-first sort. | ✅ done — `expiryStatus`/`statusStyles` ([src/lib/expiry.ts](src/lib/expiry.ts)), shown in [src/pages/Inventory.tsx](src/pages/Inventory.tsx) |
| **Expiry push reminders** | Phone push when items are about to expire (single biggest saver). | ✅ code-complete — client + SW + opt-in UI ([src/lib/push.ts](src/lib/push.ts), [src/sw.ts](src/sw.ts), [src/pages/Settings.tsx](src/pages/Settings.tsx)) + delivery Edge Function & cron ([supabase/functions/send-expiry-reminders/](supabase/functions/send-expiry-reminders/)). Remaining = **deploy** (user step: VAPID keys + `supabase functions deploy` + run `cron.sql`) |
| **Use-it-up ranking** | Cookable menus ordered so those using soonest-to-expire items come first. | ✅ done — `rankUseItUp` ([src/lib/recipes.ts](src/lib/recipes.ts)), shown in [src/pages/Menus.tsx](src/pages/Menus.tsx) |
| **Waste log** | Log thrown-out items + cost; "you wasted ฿X this month" summary. | ✅ done — *Toss* action in [src/pages/Inventory.tsx](src/pages/Inventory.tsx) + monthly view in [src/pages/WasteLog.tsx](src/pages/WasteLog.tsx) |
| **Smart shopping list** | Auto-built from low stock + almost-cookable recipes, minus what you already own. | ✅ done — `buildSuggestions` ([src/lib/shoppingList.ts](src/lib/shoppingList.ts)) wired into [src/pages/ShoppingList.tsx](src/pages/ShoppingList.tsx) |

### 6.2 — The one new piece of infra: expiry push pipeline

1. Client subscribes → endpoint stored in `push_subscriptions`. **(done — [src/lib/push.ts](src/lib/push.ts))**
2. Service worker handles `push` + `notificationclick`. **(done — [src/sw.ts](src/sw.ts))**
3. Supabase **Edge Function** `send-expiry-reminders`: for each user, find items expiring
   within *N* days and send Web Push using the VAPID **private** key (Edge Function secret).
   **(written — [supabase/functions/send-expiry-reminders/index.ts](supabase/functions/send-expiry-reminders/index.ts); needs `supabase functions deploy`)**
4. **pg_cron** runs the function daily — [supabase/functions/send-expiry-reminders/cron.sql](supabase/functions/send-expiry-reminders/cron.sql).
   **(written; run once in the SQL editor after deploy)**

All four steps stay within Supabase's free tier. Deploy steps: [supabase/functions/send-expiry-reminders/README.md](supabase/functions/send-expiry-reminders/README.md).

### 6.3 — Later extensions (deferred, not abandoned)

- **Smart pricing** — best-price memory + per-unit normalisation (per-kg / per-100g),
  store comparison, duplicate-buy warning at purchase time, cost-per-serving.
  *(All derive from the existing `purchases` table — no schema change.)*
- **Budget & analytics** — monthly grocery budget target; spend by category/month vs budget.
  *(Spend data already in `purchases`; needs a budget field on `profiles` + a dashboard.)*

---

## 7. Out of scope (v1)

- Multi-user / shared household fridges (single user per account).
- Automatic ingredient-quantity deduction from cooking (manual consume for now).
- Native iOS/Android apps (PWA only).
- Paid recipe/nutrition APIs.

---

## 8. Acceptance criteria (v1 "done")

Core (R1–R5):
- [ ] Sign up / sign in; a user only ever sees their own data.
- [ ] Add a fridge item; if no expiry given, one is **estimated from its category** and flagged.
- [ ] Items list sorts by soonest expiry and visibly marks *expiring soon* / *expired*.
- [ ] Scan a barcode to auto-fill an item's name and calories.
- [ ] "What can I cook" lists recipes as **cookable now** vs **almost** (missing items shown).
- [ ] Each recipe shows **total calories** and **calories per serving**.
- [ ] Log a purchase with a price; a spend summary/chart reflects it.
- [ ] App is installable on a phone and reachable at a public URL.
- [ ] Entire stack runs at **$0/month**.

Money-saving (§6.1, committed):
- [ ] Cookable menus are **ranked use-it-up** (soonest-to-expire ingredients first).
- [ ] Phone receives a **push reminder** for items expiring within *N* days (daily job).
- [ ] Throwing out an item **logs it with cost**; a monthly waste total is shown.
- [ ] Shopping list **auto-suggests** low-stock + almost-cookable items and **excludes** what's already in the fridge.
