# CLAUDE.md

Guidance for Claude Code when working in this repo.

## Project

**Fridge Tracker** — a mobile-first PWA to track fridge contents + expiry, show cookable
menus with calories, and record grocery prices. Goal: **save money** (stop wasting food,
buy smarter). Runs on a **$0 cloud stack** (React PWA + Supabase free tier).

## ⚠️ Always keep REQUIREMENTS.md updated

[REQUIREMENTS.md](REQUIREMENTS.md) is the **living plan / single source of truth** for
scope and priorities. Whenever scope, features, priorities, or what's-in-vs-out-of-v1
change — in the same change, update REQUIREMENTS.md to match. Do not let it drift behind
the code or the conversation.

When updating it:
- Keep the **v1 committed** vs **later extensions** split current (see §6).
- Update the **status column** (✅ done / ◐ partial / to-build) as features land.
- Update the **acceptance criteria** (§8) when scope changes.

## Stack

- Frontend: React 18 + TypeScript + Vite, Tailwind, React Router, PWA (`vite-plugin-pwa`),
  charts (`recharts`), barcode scan (`@zxing/browser`).
- Backend: Supabase — Postgres + Auth + Row-Level Security + Edge Functions + pg_cron.
- Nutrition: Open Food Facts API (free).
- Schema: [supabase/schema.sql](supabase/schema.sql); row types mirrored in [src/lib/types.ts](src/lib/types.ts).

## Key code

- Expiry status/estimation: [src/lib/expiry.ts](src/lib/expiry.ts)
- Recipe matching + use-it-up ranking: [src/lib/recipes.ts](src/lib/recipes.ts)
- Smart shopping suggestions: [src/lib/shoppingList.ts](src/lib/shoppingList.ts)
- Web Push (client): [src/lib/push.ts](src/lib/push.ts)

## Constraints

- **$0/month**: every feature must fit Supabase + static-host free tiers. No paid add-ons.
- All user data is isolated via Row-Level Security scoped to `auth.uid()`.
