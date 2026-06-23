-- ============================================================================
-- Fridge Tracker — database schema
-- Run this in the Supabase SQL editor (one time).
-- Every user-owned table uses Row-Level Security: each row is scoped to
-- auth.uid(), so users only ever see their own data even though they all
-- share the public anon key in the frontend.
-- ============================================================================

-- ---------- helper: keep updated_at fresh ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

-- ============================================================================
-- profiles  (1 row per auth user, auto-created on signup)
-- ============================================================================
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency     text not null default 'THB',
  created_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "own profile" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

-- auto-create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- categories  (global reference data: estimated shelf life per food category)
-- ============================================================================
create table if not exists public.categories (
  name                    text primary key,
  default_shelf_life_days int  not null,
  icon                    text
);

alter table public.categories enable row level security;
create policy "read categories" on public.categories
  for select to authenticated using (true);

insert into public.categories (name, default_shelf_life_days, icon) values
  ('Dairy',        7,  '🥛'),
  ('Eggs',         21, '🥚'),
  ('Fresh meat',   3,  '🥩'),
  ('Poultry',      2,  '🍗'),
  ('Fish/Seafood', 2,  '🐟'),
  ('Vegetables',   7,  '🥦'),
  ('Fruit',        7,  '🍎'),
  ('Leftovers',    4,  '🍱'),
  ('Bakery',       5,  '🍞'),
  ('Condiments',   180,'🧂'),
  ('Frozen',       90, '🧊'),
  ('Beverages',    30, '🧃'),
  ('Other',        14, '📦')
on conflict (name) do nothing;

-- ============================================================================
-- food_nutrition  (global cache of barcode -> calories, from Open Food Facts)
-- ============================================================================
create table if not exists public.food_nutrition (
  id               uuid primary key default gen_random_uuid(),
  barcode          text unique,
  name             text,
  calories_per_100g numeric,
  source           text not null default 'openfoodfacts',
  created_at       timestamptz not null default now()
);

alter table public.food_nutrition enable row level security;
create policy "read nutrition"   on public.food_nutrition for select to authenticated using (true);
create policy "insert nutrition" on public.food_nutrition for insert to authenticated with check (true);

-- ============================================================================
-- inventory_items  (Req 1: what's in the fridge + expiry)
-- ============================================================================
create table if not exists public.inventory_items (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name                text not null,
  category            text,
  quantity            numeric not null default 1,
  unit                text not null default 'pcs',
  purchase_date       date not null default current_date,
  expiry_date         date,
  is_estimated_expiry boolean not null default false,
  barcode             text,
  calories_per_100g   numeric,
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists inventory_user_expiry_idx
  on public.inventory_items (user_id, expiry_date);

alter table public.inventory_items enable row level security;
create policy "own items" on public.inventory_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop trigger if exists inventory_set_updated_at on public.inventory_items;
create trigger inventory_set_updated_at
  before update on public.inventory_items
  for each row execute function public.set_updated_at();

-- ============================================================================
-- purchases  (Req 4: price of each buy-in; kept even after item consumed)
-- ============================================================================
create table if not exists public.purchases (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_name         text not null,
  barcode           text,
  quantity          numeric not null default 1,
  unit              text not null default 'pcs',
  unit_price        numeric,
  total_price       numeric,
  currency          text not null default 'THB',
  store             text,
  purchase_date     date not null default current_date,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  created_at        timestamptz not null default now()
);

create index if not exists purchases_user_date_idx
  on public.purchases (user_id, purchase_date desc);

alter table public.purchases enable row level security;
create policy "own purchases" on public.purchases
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================================
-- recipes + recipe_ingredients  (Req 2 & 3: cookable menus + calories)
-- ============================================================================
create table if not exists public.recipes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name           text not null,
  instructions   text,
  servings       int not null default 1,
  source         text not null default 'own' check (source in ('own','api')),
  external_id    text,
  image_url      text,
  total_calories numeric,
  created_at     timestamptz not null default now()
);

alter table public.recipes enable row level security;
create policy "own recipes" on public.recipes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.recipe_ingredients (
  id              uuid primary key default gen_random_uuid(),
  recipe_id       uuid not null references public.recipes(id) on delete cascade,
  ingredient_name text not null,
  quantity        numeric not null default 1,
  unit            text not null default 'pcs',
  calories        numeric
);

create index if not exists recipe_ingredients_recipe_idx
  on public.recipe_ingredients (recipe_id);

alter table public.recipe_ingredients enable row level security;
create policy "own recipe ingredients" on public.recipe_ingredients
  for all
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));

-- ============================================================================
-- push_subscriptions  (Web Push endpoints per device)
-- ============================================================================
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth_key   text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
create policy "own subscriptions" on public.push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================================
-- waste_log  (money-saving: quantify what gets thrown away)
-- ============================================================================
create table if not exists public.waste_log (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_name         text not null,
  quantity          numeric not null default 1,
  unit              text not null default 'pcs',
  estimated_cost    numeric,
  reason            text not null default 'expired' check (reason in ('expired','spoiled','other')),
  wasted_at         date not null default current_date,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  created_at        timestamptz not null default now()
);

create index if not exists waste_user_date_idx
  on public.waste_log (user_id, wasted_at desc);

alter table public.waste_log enable row level security;
create policy "own waste" on public.waste_log
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================================
-- shopping_list  (money-saving: smart list that won't repeat what you own)
-- ============================================================================
create table if not exists public.shopping_list (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_name  text not null,
  quantity   numeric not null default 1,
  unit       text not null default 'pcs',
  source     text not null default 'manual' check (source in ('low_stock','recipe','manual')),
  is_checked boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.shopping_list enable row level security;
create policy "own shopping list" on public.shopping_list
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================================
-- DONE. Next: enable the pg_cron schedule for expiry reminders — see
-- supabase/functions/send-expiry-reminders/cron.sql after deploying the function.
-- ============================================================================
